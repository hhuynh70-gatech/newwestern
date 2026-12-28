import type { DealEvaluation, FilterCriteria, StrategyMode } from './types.js';

export function filterDeals(
  deals: DealEvaluation[],
  filters: FilterCriteria,
  shortlistIds: Set<string>,
): DealEvaluation[] {
  const query = filters.search.trim().toLowerCase();

  return deals.filter((deal) => {
    const p = deal.property;

    if (filters.shortlistOnly && !shortlistIds.has(p.id)) {
      return false;
    }
    if (!filters.showPending && p.status === 'Pending' && !filters.shortlistOnly) {
      return false;
    }
    if (filters.city !== 'All' && p.city !== filters.city) {
      return false;
    }
    if (filters.propertyType !== 'All' && p.property_type !== filters.propertyType) {
      return false;
    }
    if (filters.maxAllInCost !== null && filters.maxAllInCost > 0) {
      const refCost = deal.primaryCost ?? p.list_price;
      if (refCost !== null && refCost > filters.maxAllInCost) {
        return false;
      }
    }
    if (filters.greenFlipOnly && deal.flipBadge.tone !== 'green') {
      return false;
    }
    if (filters.greenRentOnly && deal.rentBadge.tone !== 'green') {
      return false;
    }
    if (query) {
      const hay = [p.id, p.address, p.city, p.state, p.zip, p.source]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

function getSortMetric(deal: DealEvaluation, mode: StrategyMode): number | null {
  if (mode === 'flip') return deal.flipStressed ? deal.flipStressed.roiPct : null;
  if (mode === 'rent') return deal.rentStressed ? deal.rentStressed.yieldPct : null;
  return deal.primaryYieldPct;
}

/**
 * Sorting rules:
 * 1. Deals with critical missing/corrupt data sort BELOW valid deals (soft warnings stay ranked normally).
 * 2. Negative gross-spread deals (ARV <= list + repair) pin to the bottom below valid deals.
 * 3. Remaining deals sort descending by strategy yield (All: effective dollar-exact horizon yield; Flip: ROI; Rent: annual yield).
 * 4. Tie-break by higher profit, then property ID.
 */
export function sortDeals(deals: DealEvaluation[], mode: StrategyMode): DealEvaluation[] {
  return [...deals].sort((a, b) => {
    const aTier = a.sanity.hasCritical ? 2 : a.hasNegativeGrossSpread ? 1 : 0;
    const bTier = b.sanity.hasCritical ? 2 : b.hasNegativeGrossSpread ? 1 : 0;
    if (aTier !== bTier) return aTier - bTier;

    const aYield = getSortMetric(a, mode);
    const bYield = getSortMetric(b, mode);

    if (aYield === null && bYield === null) {
      return a.property.id.localeCompare(b.property.id);
    }
    if (aYield === null) return 1;
    if (bYield === null) return -1;

    if (bYield !== aYield) return bYield - aYield;

    const aProfit =
      mode === 'flip'
        ? (a.flipStressed?.netProfit ?? -Infinity)
        : mode === 'rent'
          ? (a.rentStressed?.annualProfit ?? -Infinity)
          : (a.primaryProfit ?? -Infinity);
    const bProfit =
      mode === 'flip'
        ? (b.flipStressed?.netProfit ?? -Infinity)
        : mode === 'rent'
          ? (b.rentStressed?.annualProfit ?? -Infinity)
          : (b.primaryProfit ?? -Infinity);

    if (bProfit !== aProfit) return bProfit - aProfit;
    return a.property.id.localeCompare(b.property.id);
  });
}
