import { CITY_ZIP_PREFIXES } from './defaults.js';
import type { PropertyRecord, SanityCheckItem, SanityReport } from './types.js';

const ZIP_REGEX = /^\d{5}$/;
const STREET_REGEX = /\d+\s+[A-Za-z]/;

function isMissingNumber(val: number | null | undefined): boolean {
  return val === null || val === undefined || Number.isNaN(val) || val <= 0;
}

/**
 * Deterministic, local data-trust sanity checks across 4 categories:
 * 1. Identity & location (missing address, street format, 5-digit ZIP, city/state ZIP prefix)
 * 2. Financial completeness (list price, ARV, repair estimate, rent estimate)
 * 3. Plausibility / outliers (ARV < list, price/sqft, rent/sqft, bed/bath ratio)
 * 4. Source & freshness (Legacy System source, stale > 75 days)
 */
export function runSanityChecks(property: PropertyRecord): SanityReport {
  const checks: SanityCheckItem[] = [];

  // 1. Identity & Location
  const addr = (property.address ?? '').trim();
  const hasAddress = addr.length > 0;
  checks.push({
    id: 'address_present',
    category: 'identity',
    label: 'Street address present',
    passed: hasAddress,
    severity: 'critical',
    reason: hasAddress ? undefined : 'Missing address',
  });

  const validStreetFormat = !hasAddress ? false : STREET_REGEX.test(addr);
  checks.push({
    id: 'address_format',
    category: 'identity',
    label: 'Address format looks valid',
    passed: hasAddress ? validStreetFormat : false,
    severity: 'warning',
    reason: !hasAddress
      ? 'Address cannot be validated'
      : validStreetFormat
        ? undefined
        : 'Malformed street address',
  });

  const zip = (property.zip ?? '').trim();
  const validZip = ZIP_REGEX.test(zip);
  checks.push({
    id: 'zip_format',
    category: 'identity',
    label: '5-digit ZIP code',
    passed: validZip,
    severity: 'critical',
    reason: validZip ? undefined : zip ? `Invalid ZIP "${zip}"` : 'Missing ZIP code',
  });

  const cityMeta = property.city ? CITY_ZIP_PREFIXES[property.city] : undefined;
  let zipMatchesCity = true;
  let zipMismatchReason: string | undefined;
  if (validZip && cityMeta) {
    if (property.state && property.state.toUpperCase() !== cityMeta.state) {
      zipMatchesCity = false;
      zipMismatchReason = `State ${property.state} does not match ${property.city}`;
    } else if (!cityMeta.prefixes.some((p) => zip.startsWith(p))) {
      zipMatchesCity = false;
      zipMismatchReason = `Wrong ZIP "${zip}" for ${property.city}, ${cityMeta.state}`;
    }
  }
  checks.push({
    id: 'zip_city_match',
    category: 'identity',
    label: 'ZIP matches city & state',
    passed: validZip ? zipMatchesCity : false,
    severity: 'warning',
    reason: validZip ? zipMismatchReason : 'ZIP must be 5 digits to verify city',
  });

  // 2. Financial Completeness
  const hasListPrice = !isMissingNumber(property.list_price);
  checks.push({
    id: 'list_price_present',
    category: 'completeness',
    label: 'List price > $0',
    passed: hasListPrice,
    severity: 'critical',
    reason: hasListPrice ? undefined : 'Missing list price',
  });

  const hasArv = !isMissingNumber(property.arv_estimate);
  checks.push({
    id: 'arv_present',
    category: 'completeness',
    label: 'ARV estimate > $0',
    passed: hasArv,
    severity: 'critical',
    reason: hasArv ? undefined : 'Missing ARV estimate',
  });

  // Allow explicit 0? No — in flip/rehab deals missing/0 repair is suspicious and flagged critical.
  const hasRepair = !isMissingNumber(property.repair_estimate);
  checks.push({
    id: 'repair_present',
    category: 'completeness',
    label: 'Repair estimate > $0',
    passed: hasRepair,
    severity: 'critical',
    reason: hasRepair ? undefined : 'Missing repair cost',
  });

  const hasRent = !isMissingNumber(property.rent_estimate_monthly);
  checks.push({
    id: 'rent_present',
    category: 'completeness',
    label: 'Monthly rent estimate > $0',
    passed: hasRent,
    severity: 'critical',
    reason: hasRent ? undefined : 'Missing rent estimate',
  });

  // 3. Plausibility / Outliers
  const arvAboveList =
    hasListPrice && hasArv ? (property.arv_estimate as number) >= (property.list_price as number) : true;
  checks.push({
    id: 'arv_vs_list',
    category: 'plausibility',
    label: 'ARV ≥ list price',
    passed: arvAboveList,
    severity: 'warning',
    reason: arvAboveList ? undefined : 'ARV below list price',
  });

  let pricePerSqftOk = true;
  let pricePerSqftReason: string | undefined;
  if (hasListPrice && property.sqft && property.sqft > 0) {
    const ppsf = (property.list_price as number) / property.sqft;
    if (ppsf < 50 || ppsf > 250) {
      pricePerSqftOk = false;
      pricePerSqftReason = `Price/sqft outlier ($${Math.round(ppsf)}/sqft)`;
    }
  }
  checks.push({
    id: 'price_per_sqft',
    category: 'plausibility',
    label: 'Price/sqft in $50–$250 band',
    passed: pricePerSqftOk,
    severity: 'warning',
    reason: pricePerSqftReason,
  });

  let rentPerSqftOk = true;
  let rentPerSqftReason: string | undefined;
  if (hasRent && property.sqft && property.sqft > 0) {
    const rpsf = (property.rent_estimate_monthly as number) / property.sqft;
    if (rpsf > 2.5) {
      rentPerSqftOk = false;
      rentPerSqftReason = `High rent/sqft ($${rpsf.toFixed(2)}/sqft)`;
    }
  }
  checks.push({
    id: 'rent_per_sqft',
    category: 'plausibility',
    label: 'Rent/sqft ≤ $2.50',
    passed: rentPerSqftOk,
    severity: 'warning',
    reason: rentPerSqftReason,
  });

  let bedBathOk = true;
  let bedBathReason: string | undefined;
  if (property.beds !== null && property.baths !== null) {
    if (property.beds >= 4 && property.baths <= 1.5) {
      bedBathOk = false;
      bedBathReason = `Unusual layout (${property.beds}bd / ${property.baths}ba)`;
    } else if (property.baths > property.beds) {
      bedBathOk = false;
      bedBathReason = `More baths than beds (${property.beds}bd / ${property.baths}ba)`;
    }
  }
  checks.push({
    id: 'bed_bath_ratio',
    category: 'plausibility',
    label: 'Plausible bed/bath ratio',
    passed: bedBathOk,
    severity: 'warning',
    reason: bedBathReason,
  });

  // 4. Source & Freshness
  const notLegacy = property.source !== 'Legacy System';
  checks.push({
    id: 'source_trust',
    category: 'freshness',
    label: 'Modern data source',
    passed: notLegacy,
    severity: 'warning',
    reason: notLegacy ? undefined : 'Legacy source — verify comps',
  });

  const isFresh = property.days_listed === null || property.days_listed <= 75;
  checks.push({
    id: 'listing_freshness',
    category: 'freshness',
    label: 'Listed ≤ 75 days',
    passed: isFresh,
    severity: 'warning',
    reason: isFresh ? undefined : `Stale listing (${property.days_listed}d on market)`,
  });

  const issues = checks.filter((c) => !c.passed);
  const criticalIssues = issues.filter((c) => c.severity === 'critical');
  const softWarnings = issues.filter((c) => c.severity === 'warning');

  return {
    checks,
    issues,
    criticalIssues,
    softWarnings,
    hasCritical: criticalIssues.length > 0,
    hasWarning: softWarnings.length > 0,
    isClean: issues.length === 0,
  };
}
