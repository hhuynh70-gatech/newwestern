export type PropertyType = 'Single Family' | 'Duplex' | 'Townhouse' | (string & {});
export type PropertyStatus = 'New' | 'Active' | 'Pending' | (string & {});
export type StrategyMode = 'all' | 'flip' | 'rent';
export type BadgeTone = 'green' | 'amber' | 'red' | 'gray';

export interface PropertyRecord {
  id: string;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  property_type: PropertyType | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  year_built: number | null;
  lot_sqft: number | null;
  list_price: number | null;
  arv_estimate: number | null;
  repair_estimate: number | null;
  rent_estimate_monthly: number | null;
  days_listed: number | null;
  status: PropertyStatus | null;
  source: string | null;
  is_demo_dirty?: boolean;
}

/** Fields Maya can edit in-app to adjust estimates or fix flagged sanity issues */
export interface PropertyOverride {
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  list_price?: number | null;
  arv_estimate?: number | null;
  repair_estimate?: number | null;
  rent_estimate_monthly?: number | null;
}

export type OverrideMap = Record<string, PropertyOverride>;

export interface UnderwritingAssumptions {
  // Sensitivity & Horizon
  repair_contingency_pct: number; // default 20 (%)
  arv_shock_pct: number; // default 0 (e.g. -10 means 10% lower ARV)
  rent_shock_pct: number; // default 0 (e.g. -10 means 10% lower rent)
  horizon_years: number; // default 5

  // Transaction & Operating Costs (%)
  buy_closing_pct: number; // default 2
  sell_closing_pct: number; // default 8 (agent + closing)
  flip_hold_cost_pct: number; // default 1.5 (% of list price for 6-mo baseline, scaled by hold_months/6)
  flip_hold_months: number; // default 6
  rent_opex_pct: number; // default 35 (vacancy + mgmt + maint + tax + ins)

  // Financing Toggle (Optional Cash-on-Cash Mode)
  use_financing: boolean; // default false (All-Cash)
  rent_down_payment_pct: number; // default 20
  rent_interest_rate_pct: number; // default 7.0
  rent_loan_term_years: number; // default 30
  flip_down_payment_pct: number; // default 10 (100% of rehab financed)
  flip_interest_rate_pct: number; // default 11.0 (interest-only)
  flip_origination_points: number; // default 2.0
}

export type SanityCategory =
  | 'identity'
  | 'completeness'
  | 'plausibility'
  | 'freshness';

export type SanitySeverity = 'critical' | 'warning';

export interface SanityCheckItem {
  id: string;
  category: SanityCategory;
  label: string;
  passed: boolean;
  severity: SanitySeverity;
  reason?: string;
}

export interface SanityReport {
  checks: SanityCheckItem[];
  issues: SanityCheckItem[];
  criticalIssues: SanityCheckItem[];
  softWarnings: SanityCheckItem[];
  hasCritical: boolean;
  hasWarning: boolean;
  isClean: boolean;
}

export interface FlipMetrics {
  buyClose: number;
  holdCost: number;
  sellCost: number;
  effectiveRepair: number;
  effectiveArv: number;
  totalProjectCost: number;
  loanAmount: number;
  originationFee: number;
  interestCost: number;
  cashInvested: number;
  netProfit: number;
  roiPct: number; // decimal e.g. 0.228 = 22.8%
}

export interface RentMetrics {
  buyClose: number;
  effectiveRepair: number;
  effectiveMonthlyRent: number;
  annualGrossRent: number;
  annualOpex: number;
  annualNoi: number;
  totalProjectCost: number;
  loanAmount: number;
  annualDebtService: number;
  cashInvested: number;
  annualProfit: number; // NOI when all-cash; Cash Flow when financed
  yieldPct: number; // Cap rate when all-cash; Cash-on-Cash when financed
}

export interface StrategyBadge {
  label: string;
  tone: BadgeTone;
}

export interface DealEvaluation {
  property: PropertyRecord;
  rawProperty: PropertyRecord;
  overridesApplied: string[];
  sanity: SanityReport;

  /** Gross spread before closing/holding/selling costs: ARV - (list + repair) */
  grossSpread: number | null;
  allInPctOfArv: number | null;
  hasNegativeGrossSpread: boolean;

  /** Conservative (stressed by contingency & shock assumptions) */
  flipStressed: FlipMetrics | null;
  rentStressed: RentMetrics | null;

  /** Base (0% repair contingency, 0% ARV/rent shock, still honors cost & financing settings) */
  flipBase: FlipMetrics | null;
  rentBase: RentMetrics | null;

  /** Horizon comparison (dollar-exact using stressed numbers) */
  horizonRentProfit: number | null;
  rentBeatsFlipInHorizon: boolean | null;
  breakEvenYears: number | null; // null if cannot compute or rent annualProfit <= 0; 0 if flipProfit <= 0 & rent > 0

  /** Primary display values used for compact row sorting */
  effectiveStrategy: 'flip' | 'rent' | 'incomplete';
  primaryCost: number | null;
  primaryProfit: number | null;
  primaryYieldPct: number | null;

  flipBadge: StrategyBadge;
  rentBadge: StrategyBadge;
}

export interface FilterCriteria {
  search: string;
  city: string;
  propertyType: string;
  showPending: boolean;
  maxAllInCost: number | null;
  greenFlipOnly: boolean;
  greenRentOnly: boolean;
  shortlistOnly: boolean;
}
