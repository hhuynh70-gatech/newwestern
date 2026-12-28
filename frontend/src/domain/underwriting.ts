import { BADGE_THRESHOLDS } from './defaults.js';
import { runSanityChecks } from './sanity.js';
import type {
  DealEvaluation,
  FlipMetrics,
  PropertyOverride,
  PropertyRecord,
  RentMetrics,
  StrategyBadge,
  UnderwritingAssumptions,
} from './types.js';

function isPositiveNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/** Annual debt service for a standard fixed-rate amortizing mortgage */
export function calculateAnnualDebtService(
  principal: number,
  annualRatePct: number,
  termYears: number,
): number {
  if (principal <= 0 || termYears <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  const n = termYears * 12;
  if (r === 0) return (principal / n) * 12;
  const monthly = (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  return monthly * 12;
}

export function applyOverrides(
  raw: PropertyRecord,
  override?: PropertyOverride,
): { merged: PropertyRecord; fields: string[] } {
  if (!override) return { merged: raw, fields: [] };
  const merged: PropertyRecord = { ...raw };
  const fields: string[] = [];
  const keys = Object.keys(override) as (keyof PropertyOverride)[];

  for (const key of keys) {
    if (override[key] !== undefined) {
      const prev = raw[key];
      const next = override[key];
      if (prev !== next) {
        (merged as unknown as Record<string, unknown>)[key] = next;
        fields.push(key);
      }
    }
  }
  return { merged, fields };
}

export function computeFlipMetrics(
  listPrice: number,
  repairEstimate: number,
  arvEstimate: number,
  assumptions: UnderwritingAssumptions,
  applyStress: boolean,
): FlipMetrics {
  const repairMult = applyStress ? 1 + assumptions.repair_contingency_pct / 100 : 1;
  const arvMult = applyStress ? 1 + assumptions.arv_shock_pct / 100 : 1;

  const effectiveRepair = repairEstimate * repairMult;
  const effectiveArv = arvEstimate * arvMult;

  const buyClose = listPrice * (assumptions.buy_closing_pct / 100);
  // Base hold cost % corresponds to 6 months; scales linearly with hold months
  const holdCost =
    listPrice * (assumptions.flip_hold_cost_pct / 100) * (assumptions.flip_hold_months / 6);
  const sellCost = effectiveArv * (assumptions.sell_closing_pct / 100);

  if (!assumptions.use_financing) {
    const totalProjectCost = listPrice + effectiveRepair + buyClose + holdCost + sellCost;
    const netProfit = effectiveArv - totalProjectCost;
    const roiPct = totalProjectCost > 0 ? netProfit / totalProjectCost : 0;
    return {
      buyClose,
      holdCost,
      sellCost,
      effectiveRepair,
      effectiveArv,
      totalProjectCost,
      loanAmount: 0,
      originationFee: 0,
      interestCost: 0,
      cashInvested: totalProjectCost,
      netProfit,
      roiPct,
    };
  }

  // Financed Flip: down payment on list_price + 100% rehab financed, interest-only, origination points
  const downPayment = listPrice * (assumptions.flip_down_payment_pct / 100);
  const loanAmount = listPrice - downPayment + effectiveRepair;
  const originationFee = loanAmount * (assumptions.flip_origination_points / 100);
  const interestCost =
    loanAmount * (assumptions.flip_interest_rate_pct / 100) * (assumptions.flip_hold_months / 12);

  const totalProjectCost =
    listPrice + effectiveRepair + buyClose + holdCost + sellCost + originationFee + interestCost;
  const cashInvested = downPayment + buyClose + holdCost + originationFee + interestCost;
  const netProfit = effectiveArv - totalProjectCost;
  const roiPct = cashInvested > 0 ? netProfit / cashInvested : 0;

  return {
    buyClose,
    holdCost,
    sellCost,
    effectiveRepair,
    effectiveArv,
    totalProjectCost,
    loanAmount,
    originationFee,
    interestCost,
    cashInvested,
    netProfit,
    roiPct,
  };
}

export function computeRentMetrics(
  listPrice: number,
  repairEstimate: number,
  monthlyRent: number,
  assumptions: UnderwritingAssumptions,
  applyStress: boolean,
): RentMetrics {
  const repairMult = applyStress ? 1 + assumptions.repair_contingency_pct / 100 : 1;
  const rentMult = applyStress ? 1 + assumptions.rent_shock_pct / 100 : 1;

  const effectiveRepair = repairEstimate * repairMult;
  const effectiveMonthlyRent = monthlyRent * rentMult;

  const buyClose = listPrice * (assumptions.buy_closing_pct / 100);
  const annualGrossRent = effectiveMonthlyRent * 12;
  const annualOpex = annualGrossRent * (assumptions.rent_opex_pct / 100);
  const annualNoi = annualGrossRent - annualOpex;
  const totalProjectCost = listPrice + effectiveRepair + buyClose;

  if (!assumptions.use_financing) {
    const yieldPct = totalProjectCost > 0 ? annualNoi / totalProjectCost : 0;
    return {
      buyClose,
      effectiveRepair,
      effectiveMonthlyRent,
      annualGrossRent,
      annualOpex,
      annualNoi,
      totalProjectCost,
      loanAmount: 0,
      annualDebtService: 0,
      cashInvested: totalProjectCost,
      annualProfit: annualNoi,
      yieldPct,
    };
  }

  // Financed Rental: down payment on list price; repair & buy close paid in cash upfront
  const downPayment = listPrice * (assumptions.rent_down_payment_pct / 100);
  const loanAmount = listPrice - downPayment;
  const annualDebtService = calculateAnnualDebtService(
    loanAmount,
    assumptions.rent_interest_rate_pct,
    assumptions.rent_loan_term_years,
  );
  const cashInvested = downPayment + effectiveRepair + buyClose;
  const annualProfit = annualNoi - annualDebtService;
  const yieldPct = cashInvested > 0 ? annualProfit / cashInvested : 0;

  return {
    buyClose,
    effectiveRepair,
    effectiveMonthlyRent,
    annualGrossRent,
    annualOpex,
    annualNoi,
    totalProjectCost,
    loanAmount,
    annualDebtService,
    cashInvested,
    annualProfit,
    yieldPct,
  };
}

export function getFlipBadge(roiPct: number | null): StrategyBadge {
  if (roiPct === null) return { label: 'Flip: —', tone: 'gray' };
  const pct = (roiPct * 100).toFixed(1);
  if (roiPct >= BADGE_THRESHOLDS.flipGreen) {
    return { label: `Flip ${pct}%`, tone: 'green' };
  }
  if (roiPct >= BADGE_THRESHOLDS.flipAmber) {
    return { label: `Flip ${pct}%`, tone: 'amber' };
  }
  return { label: `Flip ${pct}%`, tone: 'red' };
}

export function getRentBadge(yieldPct: number | null): StrategyBadge {
  if (yieldPct === null) return { label: 'Rent: —', tone: 'gray' };
  const pct = (yieldPct * 100).toFixed(1);
  if (yieldPct >= BADGE_THRESHOLDS.rentGreen) {
    return { label: `Rent ${pct}%`, tone: 'green' };
  }
  if (yieldPct >= BADGE_THRESHOLDS.rentAmber) {
    return { label: `Rent ${pct}%`, tone: 'amber' };
  }
  return { label: `Rent ${pct}%`, tone: 'red' };
}

export function evaluateDeal(
  rawProperty: PropertyRecord,
  assumptions: UnderwritingAssumptions,
  override?: PropertyOverride,
): DealEvaluation {
  const { merged: property, fields: overridesApplied } = applyOverrides(rawProperty, override);
  const sanity = runSanityChecks(property);

  const hasList = isPositiveNumber(property.list_price);
  const hasArv = isPositiveNumber(property.arv_estimate);
  const hasRepair = isPositiveNumber(property.repair_estimate);
  const hasRent = isPositiveNumber(property.rent_estimate_monthly);

  const canComputeSpread = hasList && hasArv && hasRepair;
  const grossSpread = canComputeSpread
    ? (property.arv_estimate as number) -
      ((property.list_price as number) + (property.repair_estimate as number))
    : null;
  const allInPctOfArv =
    canComputeSpread && (property.arv_estimate as number) > 0
      ? ((property.list_price as number) + (property.repair_estimate as number)) /
        (property.arv_estimate as number)
      : null;
  const hasNegativeGrossSpread = grossSpread !== null && grossSpread <= 0;

  const canComputeFlip = hasList && hasArv && hasRepair;
  const canComputeRent = hasList && hasRepair && hasRent;

  const flipStressed = canComputeFlip
    ? computeFlipMetrics(
        property.list_price as number,
        property.repair_estimate as number,
        property.arv_estimate as number,
        assumptions,
        true,
      )
    : null;
  const flipBase = canComputeFlip
    ? computeFlipMetrics(
        property.list_price as number,
        property.repair_estimate as number,
        property.arv_estimate as number,
        assumptions,
        false,
      )
    : null;

  const rentStressed = canComputeRent
    ? computeRentMetrics(
        property.list_price as number,
        property.repair_estimate as number,
        property.rent_estimate_monthly as number,
        assumptions,
        true,
      )
    : null;
  const rentBase = canComputeRent
    ? computeRentMetrics(
        property.list_price as number,
        property.repair_estimate as number,
        property.rent_estimate_monthly as number,
        assumptions,
        false,
      )
    : null;

  // Dollar-exact horizon comparison
  const horizonRentProfit = rentStressed
    ? rentStressed.annualProfit * assumptions.horizon_years
    : null;

  let rentBeatsFlipInHorizon: boolean | null = null;
  let breakEvenYears: number | null = null;

  if (flipStressed && rentStressed) {
    rentBeatsFlipInHorizon = rentStressed.annualProfit * assumptions.horizon_years >= flipStressed.netProfit;
    if (flipStressed.netProfit <= 0 && rentStressed.annualProfit > 0) {
      breakEvenYears = 0;
    } else if (flipStressed.netProfit > 0 && rentStressed.annualProfit > 0) {
      breakEvenYears = flipStressed.netProfit / rentStressed.annualProfit;
    } else {
      breakEvenYears = null;
    }
  }

  let effectiveStrategy: 'flip' | 'rent' | 'incomplete' = 'incomplete';
  let primaryCost: number | null = null;
  let primaryProfit: number | null = null;
  let primaryYieldPct: number | null = null;

  if (flipStressed && rentStressed) {
    if (rentBeatsFlipInHorizon) {
      effectiveStrategy = 'rent';
      primaryCost = rentStressed.cashInvested;
      primaryProfit = rentStressed.annualProfit;
      primaryYieldPct = rentStressed.yieldPct;
    } else {
      effectiveStrategy = 'flip';
      primaryCost = flipStressed.cashInvested;
      primaryProfit = flipStressed.netProfit;
      primaryYieldPct = flipStressed.roiPct;
    }
  } else if (flipStressed) {
    effectiveStrategy = 'flip';
    primaryCost = flipStressed.cashInvested;
    primaryProfit = flipStressed.netProfit;
    primaryYieldPct = flipStressed.roiPct;
  } else if (rentStressed) {
    effectiveStrategy = 'rent';
    primaryCost = rentStressed.cashInvested;
    primaryProfit = rentStressed.annualProfit;
    primaryYieldPct = rentStressed.yieldPct;
  }

  return {
    property,
    rawProperty,
    overridesApplied,
    sanity,
    grossSpread,
    allInPctOfArv,
    hasNegativeGrossSpread,
    flipStressed,
    rentStressed,
    flipBase,
    rentBase,
    horizonRentProfit,
    rentBeatsFlipInHorizon,
    breakEvenYears,
    effectiveStrategy,
    primaryCost,
    primaryProfit,
    primaryYieldPct,
    flipBadge: getFlipBadge(flipStressed ? flipStressed.roiPct : null),
    rentBadge: getRentBadge(rentStressed ? rentStressed.yieldPct : null),
  };
}
