import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ASSUMPTIONS,
  calculateAnnualDebtService,
  computeFlipMetrics,
  computeRentMetrics,
  evaluateDeal,
  getFlipBadge,
  getRentBadge,
  type PropertyRecord,
} from '../src/domain/index.js';

const P001: PropertyRecord = {
  id: 'P001',
  address: '1525 Hickory Ln',
  city: 'Fort Worth',
  state: 'TX',
  zip: '76114',
  property_type: 'Single Family',
  beds: 2,
  baths: 3,
  sqft: 1976,
  year_built: 1986,
  lot_sqft: 5535,
  list_price: 156000,
  arv_estimate: 254000,
  repair_estimate: 25000,
  rent_estimate_monthly: 2660,
  days_listed: 28,
  status: 'Active',
  source: 'Partner Feed',
};

const P010: PropertyRecord = {
  id: 'P010',
  address: '400 Test St',
  city: 'Houston',
  state: 'TX',
  zip: '77098',
  property_type: 'Single Family',
  beds: 3,
  baths: 2,
  sqft: 1800,
  year_built: 1980,
  lot_sqft: 5000,
  list_price: 256000,
  arv_estimate: 275000,
  repair_estimate: 41000,
  rent_estimate_monthly: 1940,
  days_listed: 52,
  status: 'Active',
  source: 'Legacy System',
};

describe('underwriting math (All-Cash)', () => {
  it('computes P001 base & +20% stressed flip metrics by hand', () => {
    // Base: list 156000 + repair 25000 + buyClose(2%) 3120 + hold(1.5%) 2340 + sell(8% ARV) 20320 = 206780
    const base = computeFlipMetrics(156000, 25000, 254000, DEFAULT_ASSUMPTIONS, false);
    expect(base.buyClose).toBeCloseTo(3120, 2);
    expect(base.holdCost).toBeCloseTo(2340, 2);
    expect(base.sellCost).toBeCloseTo(20320, 2);
    expect(base.totalProjectCost).toBeCloseTo(206780, 2);
    expect(base.netProfit).toBeCloseTo(47220, 2);
    expect(base.roiPct).toBeCloseTo(47220 / 206780, 6);

    // Stressed (+20% repair -> 30000): total = 211780, profit = 42220
    const stressed = computeFlipMetrics(156000, 25000, 254000, DEFAULT_ASSUMPTIONS, true);
    expect(stressed.effectiveRepair).toBeCloseTo(30000, 2);
    expect(stressed.totalProjectCost).toBeCloseTo(211780, 2);
    expect(stressed.netProfit).toBeCloseTo(42220, 2);
    expect(stressed.roiPct).toBeCloseTo(42220 / 211780, 6);
  });

  it('computes P001 base & stressed rent metrics (cap rate) by hand', () => {
    // Annual gross: 2660 * 12 = 31920, NOI (65%) = 20748
    // Base basis: 156000 + 25000 + 3120 = 184120
    const base = computeRentMetrics(156000, 25000, 2660, DEFAULT_ASSUMPTIONS, false);
    expect(base.annualGrossRent).toBeCloseTo(31920, 2);
    expect(base.annualNoi).toBeCloseTo(20748, 2);
    expect(base.totalProjectCost).toBeCloseTo(184120, 2);
    expect(base.yieldPct).toBeCloseTo(20748 / 184120, 6);

    // Stressed (+20% repair -> 30000): basis = 189120
    const stressed = computeRentMetrics(156000, 25000, 2660, DEFAULT_ASSUMPTIONS, true);
    expect(stressed.totalProjectCost).toBeCloseTo(189120, 2);
    expect(stressed.yieldPct).toBeCloseTo(20748 / 189120, 6);
  });

  it('scales flip hold costs linearly with hold months and applies ARV/rent shocks', () => {
    const custom = {
      ...DEFAULT_ASSUMPTIONS,
      flip_hold_months: 12,
      arv_shock_pct: -10,
      rent_shock_pct: -10,
    };
    const flip = computeFlipMetrics(100000, 20000, 200000, custom, true);
    expect(flip.holdCost).toBeCloseTo(3000, 2); // 1.5% * 2
    expect(flip.effectiveArv).toBeCloseTo(180000, 2);

    const rent = computeRentMetrics(100000, 20000, 2000, custom, true);
    expect(rent.effectiveMonthlyRent).toBeCloseTo(1800, 2);
  });

  it('flags P010 as negative gross spread (-$22,000)', () => {
    const ev = evaluateDeal(P010, DEFAULT_ASSUMPTIONS);
    expect(ev.grossSpread).toBe(-22000);
    expect(ev.hasNegativeGrossSpread).toBe(true);
    expect(ev.flipStressed?.netProfit).toBeLessThan(0);
    expect(ev.flipBadge.tone).toBe('red');
    expect(ev.breakEvenYears).toBe(0);
  });

  it('handles missing repair/rent safely without fake $0 math', () => {
    const missing: PropertyRecord = {
      ...P001,
      id: 'M001',
      repair_estimate: null,
      rent_estimate_monthly: null,
    };
    const ev = evaluateDeal(missing, DEFAULT_ASSUMPTIONS);
    expect(ev.grossSpread).toBeNull();
    expect(ev.flipStressed).toBeNull();
    expect(ev.rentStressed).toBeNull();
    expect(ev.primaryCost).toBeNull();
    expect(ev.primaryProfit).toBeNull();
    expect(ev.flipBadge.tone).toBe('gray');
    expect(ev.rentBadge.tone).toBe('gray');
    expect(ev.sanity.hasCritical).toBe(true);
  });
});

describe('underwriting math (Financed Cash-on-Cash)', () => {
  it('computes fixed mortgage annual debt service accurately', () => {
    // $160,000 @ 7.0% for 30 years => ~$1,064.48/mo => ~$12,773.81/yr
    const ads = calculateAnnualDebtService(160000, 7.0, 30);
    expect(ads).toBeCloseTo(12773.81, 0);
  });

  it('reduces flip profit by interest + origination points when financed', () => {
    const cashEval = evaluateDeal(P001, { ...DEFAULT_ASSUMPTIONS, use_financing: false });
    const finEval = evaluateDeal(P001, { ...DEFAULT_ASSUMPTIONS, use_financing: true });

    expect(finEval.flipStressed!.loanAmount).toBeCloseTo(156000 * 0.9 + 30000, 2);
    expect(finEval.flipStressed!.netProfit).toBeLessThan(cashEval.flipStressed!.netProfit);
    expect(finEval.flipStressed!.cashInvested).toBeLessThan(cashEval.flipStressed!.cashInvested);
    expect(finEval.rentStressed!.annualDebtService).toBeGreaterThan(0);
  });
});

describe('dollar-exact horizon comparison & dual badges', () => {
  it('assigns correct green/amber/red thresholds for Flip and Rent badges', () => {
    expect(getFlipBadge(0.15).tone).toBe('green');
    expect(getFlipBadge(0.08).tone).toBe('amber');
    expect(getFlipBadge(0.049).tone).toBe('red');
    expect(getFlipBadge(-0.05).tone).toBe('red');
    expect(getFlipBadge(null).tone).toBe('gray');

    expect(getRentBadge(0.07).tone).toBe('green');
    expect(getRentBadge(0.06).tone).toBe('amber');
    expect(getRentBadge(0.049).tone).toBe('red');
    expect(getRentBadge(null).tone).toBe('gray');
  });

  it('detects P023-style edge case where 5-yr dollar profit still favors Flip (break-even > 5 yrs)', () => {
    const p023Like: PropertyRecord = {
      id: 'P023',
      address: '100 Pine St',
      city: 'Atlanta',
      state: 'GA',
      zip: '30354',
      property_type: 'Single Family',
      beds: 3,
      baths: 2,
      sqft: 2000,
      year_built: 1995,
      lot_sqft: 6000,
      list_price: 200000,
      arv_estimate: 380000,
      repair_estimate: 30000,
      rent_estimate_monthly: 2200,
      days_listed: 30,
      status: 'Active',
      source: 'Agent Listing',
    };
    const ev = evaluateDeal(p023Like, { ...DEFAULT_ASSUMPTIONS, horizon_years: 5 });
    expect(ev.breakEvenYears).not.toBeNull();
    expect(ev.breakEvenYears!).toBeGreaterThan(5);
    expect(ev.rentBeatsFlipInHorizon).toBe(false);
    expect(ev.effectiveStrategy).toBe('flip');
  });
});
