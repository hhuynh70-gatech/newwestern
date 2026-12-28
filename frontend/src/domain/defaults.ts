import type { PropertyRecord, UnderwritingAssumptions } from './types.js';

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

/** Dual-badge thresholds settled in /grill-me Round 4 */
export const BADGE_THRESHOLDS = {
  flipGreen: 0.15, // >= 15% ROI
  flipAmber: 0.05, // 5% - 14.9%
  rentGreen: 0.07, // >= 7% annual yield
  rentAmber: 0.05, // 5% - 6.9%
};

/** Expected 3-digit ZIP prefixes by city/state present in the dataset */
export const CITY_ZIP_PREFIXES: Record<string, { state: string; prefixes: string[] }> = {
  'Fort Worth': { state: 'TX', prefixes: ['760', '761', '762'] },
  Dallas: { state: 'TX', prefixes: ['752', '753'] },
  Houston: { state: 'TX', prefixes: ['770', '772', '773', '774', '775'] },
  Atlanta: { state: 'GA', prefixes: ['303', '311'] },
  Memphis: { state: 'TN', prefixes: ['381', '375'] },
  Indianapolis: { state: 'IN', prefixes: ['462'] },
  'Kansas City': { state: 'MO', prefixes: ['641', '640'] },
};

/** Clearly tagged demo records injected only when Maya toggles "Simulate Dirty Data (3)" */
export const DIRTY_DEMO_PROPERTIES: PropertyRecord[] = [
  {
    id: 'D001',
    address: '',
    city: 'Dallas',
    state: 'TX',
    zip: '752X',
    property_type: 'Single Family',
    beds: 3,
    baths: 2,
    sqft: 1850,
    year_built: 1994,
    lot_sqft: 6200,
    list_price: 195000,
    arv_estimate: 285000,
    repair_estimate: 32000,
    rent_estimate_monthly: 2250,
    days_listed: 12,
    status: 'New',
    source: 'Agent Listing',
    is_demo_dirty: true,
  },
  {
    id: 'D002',
    address: '418 Peachtree Ridge Rd',
    city: 'Dallas',
    state: 'TX',
    zip: '30301',
    property_type: 'Townhouse',
    beds: 3,
    baths: 2,
    sqft: 1620,
    year_built: 2001,
    lot_sqft: 3100,
    list_price: 268000,
    arv_estimate: 245000,
    repair_estimate: 28000,
    rent_estimate_monthly: 2100,
    days_listed: 39,
    status: 'Active',
    source: 'Legacy System',
    is_demo_dirty: true,
  },
  {
    id: 'D003',
    address: '890 Oakridge Blvd',
    city: 'Houston',
    state: 'TX',
    zip: '77024',
    property_type: 'Duplex',
    beds: 4,
    baths: 2,
    sqft: 2180,
    year_built: 1978,
    lot_sqft: 7400,
    list_price: 210000,
    arv_estimate: 315000,
    repair_estimate: null,
    rent_estimate_monthly: null,
    days_listed: 6,
    status: 'New',
    source: 'Partner Feed',
    is_demo_dirty: true,
  },
];

export const DEFAULT_FILTERS = {
  search: '',
  city: 'All',
  propertyType: 'All',
  showPending: false,
  maxAllInCost: null as number | null,
  greenFlipOnly: false,
  greenRentOnly: false,
  shortlistOnly: false,
};
