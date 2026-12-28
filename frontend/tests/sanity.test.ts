import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ASSUMPTIONS,
  DIRTY_DEMO_PROPERTIES,
  evaluateDeal,
  runSanityChecks,
  type PropertyRecord,
} from '../src/domain/index.js';

const CLEAN_PROPERTY: PropertyRecord = {
  id: 'C001',
  address: '1200 Elmwood Dr',
  city: 'Dallas',
  state: 'TX',
  zip: '75214',
  property_type: 'Single Family',
  beds: 3,
  baths: 2,
  sqft: 1800,
  year_built: 1998,
  lot_sqft: 6000,
  list_price: 200000,
  arv_estimate: 290000,
  repair_estimate: 30000,
  rent_estimate_monthly: 2200,
  days_listed: 14,
  status: 'Active',
  source: 'Partner Feed',
};

describe('data trust sanity checks', () => {
  it('marks a clean listing as Verified with zero issues', () => {
    const report = runSanityChecks(CLEAN_PROPERTY);
    expect(report.isClean).toBe(true);
    expect(report.hasCritical).toBe(false);
    expect(report.hasWarning).toBe(false);
    expect(report.checks.every((c) => c.passed)).toBe(true);
  });

  it('catches missing address and invalid ZIP on demo dirty record D001', () => {
    const d001 = DIRTY_DEMO_PROPERTIES.find((p) => p.id === 'D001')!;
    const report = runSanityChecks(d001);
    expect(report.hasCritical).toBe(true);
    expect(report.criticalIssues.map((i) => i.id)).toContain('address_present');
    expect(report.criticalIssues.map((i) => i.id)).toContain('zip_format');
  });

  it('catches ZIP/city mismatch, ARV < list price, and Legacy System on D002', () => {
    const d002 = DIRTY_DEMO_PROPERTIES.find((p) => p.id === 'D002')!;
    const report = runSanityChecks(d002);
    expect(report.hasWarning).toBe(true);
    const ids = report.issues.map((i) => i.id);
    expect(ids).toContain('zip_city_match');
    expect(ids).toContain('arv_vs_list');
    expect(ids).toContain('source_trust');
  });

  it('catches missing repair & rent on D003', () => {
    const d003 = DIRTY_DEMO_PROPERTIES.find((p) => p.id === 'D003')!;
    const report = runSanityChecks(d003);
    expect(report.hasCritical).toBe(true);
    const ids = report.criticalIssues.map((i) => i.id);
    expect(ids).toContain('repair_present');
    expect(ids).toContain('rent_present');
  });

  it('flags plausibility outliers (rent/sqft, price/sqft, 5bd/1ba, stale)', () => {
    const weird: PropertyRecord = {
      ...CLEAN_PROPERTY,
      sqft: 800,
      list_price: 260000, // $325/sqft
      rent_estimate_monthly: 2800, // $3.50/sqft
      beds: 5,
      baths: 1,
      days_listed: 90,
    };
    const report = runSanityChecks(weird);
    const ids = report.softWarnings.map((i) => i.id);
    expect(ids).toContain('price_per_sqft');
    expect(ids).toContain('rent_per_sqft');
    expect(ids).toContain('bed_bath_ratio');
    expect(ids).toContain('listing_freshness');
  });

  it('clears critical flags when Maya saves an in-app override', () => {
    const d001 = DIRTY_DEMO_PROPERTIES.find((p) => p.id === 'D001')!;
    const fixed = evaluateDeal(d001, DEFAULT_ASSUMPTIONS, {
      address: '550 Oak St',
      zip: '75214',
    });
    expect(fixed.sanity.hasCritical).toBe(false);
    expect(fixed.sanity.isClean).toBe(true);
    expect(fixed.overridesApplied).toEqual(expect.arrayContaining(['address', 'zip']));
  });
});
