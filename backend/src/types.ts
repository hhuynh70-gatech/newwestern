export interface PropertyRecord {
  id: string;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  property_type: string | null;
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
  status: string | null;
  source: string | null;
}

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
  repair_contingency_pct: number;
  arv_shock_pct: number;
  rent_shock_pct: number;
  horizon_years: number;
  buy_closing_pct: number;
  sell_closing_pct: number;
  flip_hold_cost_pct: number;
  flip_hold_months: number;
  rent_opex_pct: number;
  use_financing: boolean;
  rent_down_payment_pct: number;
  rent_interest_rate_pct: number;
  rent_loan_term_years: number;
  flip_down_payment_pct: number;
  flip_interest_rate_pct: number;
  flip_origination_points: number;
}

export const DEFAULT_ASSUMPTIONS: UnderwritingAssumptions = {
  repair_contingency_pct: 20,
  arv_shock_pct: 0,
  rent_shock_pct: 0,
  horizon_years: 5,
  buy_closing_pct: 2,
  sell_closing_pct: 8,
  flip_hold_cost_pct: 1.5,
  flip_hold_months: 6,
  rent_opex_pct: 35,
  use_financing: false,
  rent_down_payment_pct: 20,
  rent_interest_rate_pct: 7.0,
  rent_loan_term_years: 30,
  flip_down_payment_pct: 10,
  flip_interest_rate_pct: 11.0,
  flip_origination_points: 2.0,
};
