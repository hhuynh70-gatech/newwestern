import type { DealEvaluation, StrategyMode } from '@deallens/shared';
import { Bookmark, ChevronRight } from 'lucide-react';
import { formatBreakEven, formatCompactCurrency, formatCurrency } from '../lib/format';
import { MetricBadge, NegativeSpreadBadge, SanityChip } from './Badges';

interface DealListProps {
  deals: DealEvaluation[];
  mode: StrategyMode;
  shortlistIds: Set<string>;
  onSelect: (id: string) => void;
  onToggleShortlist: (id: string) => void;
}

function getRowNumbers(deal: DealEvaluation, mode: StrategyMode) {
  if (mode === 'flip') {
    return {
      cost: deal.flipStressed?.cashInvested ?? null,
      profit: deal.flipStressed?.netProfit ?? null,
      profitSub: 'one-time net',
    };
  }
  if (mode === 'rent') {
    return {
      cost: deal.rentStressed?.cashInvested ?? null,
      profit: deal.rentStressed?.annualProfit ?? null,
      profitSub: '/ yr net',
    };
  }
  if (deal.effectiveStrategy === 'rent') {
    return {
      cost: deal.rentStressed?.cashInvested ?? null,
      profit: deal.rentStressed?.annualProfit ?? null,
      profitSub: '/ yr rent',
    };
  }
  if (deal.effectiveStrategy === 'flip') {
    return {
      cost: deal.flipStressed?.cashInvested ?? null,
      profit: deal.flipStressed?.netProfit ?? null,
      profitSub: 'flip net',
    };
  }
  return { cost: null, profit: null, profitSub: 'incomplete' };
}

export function DealList({
  deals,
  mode,
  shortlistIds,
  onSelect,
  onToggleShortlist,
}: DealListProps) {
  if (deals.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
        <p className="text-sm font-semibold text-slate-700">No deals match your filters.</p>
        <p className="mt-1 text-xs text-slate-500">
          Try clearing a filter chip or enabling &ldquo;Show Pending&rdquo;.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Desktop compact table */}
      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              <th className="w-10 px-3 py-2.5 text-center">#</th>
              <th className="px-3 py-2.5">Property &amp; Trust</th>
              <th className="px-3 py-2.5 text-right">Est. Cost</th>
              <th className="px-3 py-2.5 text-right">Est. Profit</th>
              <th className="px-3 py-2.5">Flip &amp; Rent Yield</th>
              <th className="px-3 py-2.5 text-right">Rent Break-Even</th>
              <th className="w-16 px-3 py-2.5 text-center">Save</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {deals.map((deal, idx) => {
              const p = deal.property;
              const nums = getRowNumbers(deal, mode);
              const isSaved = shortlistIds.has(p.id);
              const addressLabel = p.address?.trim() ? p.address : '(Missing address)';

              return (
                <tr
                  key={p.id}
                  onClick={() => onSelect(p.id)}
                  className={`group cursor-pointer transition hover:bg-slate-50 ${
                    deal.sanity.hasCritical
                      ? 'bg-amber-50/40'
                      : deal.hasNegativeGrossSpread
                        ? 'bg-rose-50/25'
                        : ''
                  }`}
                >
                  <td className="px-3 py-2.5 text-center text-xs font-semibold text-slate-400 tabular-nums">
                    {idx + 1}
                  </td>

                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-semibold ${
                          p.address?.trim() ? 'text-slate-900' : 'italic text-amber-800'
                        }`}
                      >
                        {addressLabel}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">{p.id}</span>
                      {p.status === 'Pending' && (
                        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          Pending
                        </span>
                      )}
                      {p.is_demo_dirty && (
                        <span className="rounded border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                          Demo Dirty
                        </span>
                      )}
                      {deal.overridesApplied.length > 0 && (
                        <span className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                          User-edited
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span>
                        {p.city ?? '—'}, {p.state ?? '—'} {p.zip ?? '—'}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span>
                        {p.beds ?? '—'}bd/{p.baths ?? '—'}ba · {p.sqft?.toLocaleString() ?? '—'} sqft
                      </span>
                      <span className="text-slate-300">•</span>
                      <SanityChip sanity={deal.sanity} />
                      {deal.hasNegativeGrossSpread && <NegativeSpreadBadge />}
                    </div>
                  </td>

                  <td className="px-3 py-2.5 text-right tabular-nums">
                    <div className="font-semibold text-slate-900">
                      {formatCurrency(nums.cost)}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      List {formatCompactCurrency(p.list_price)}
                    </div>
                  </td>

                  <td className="px-3 py-2.5 text-right tabular-nums">
                    <div
                      className={`font-semibold ${
                        nums.profit === null
                          ? 'text-slate-400'
                          : nums.profit < 0
                            ? 'text-rose-600'
                            : 'text-emerald-700'
                      }`}
                    >
                      {formatCurrency(nums.profit)}
                    </div>
                    <div className="text-[11px] text-slate-400">{nums.profitSub}</div>
                  </td>

                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <MetricBadge badge={deal.flipBadge} />
                      <MetricBadge badge={deal.rentBadge} />
                    </div>
                  </td>

                  <td className="px-3 py-2.5 text-right tabular-nums">
                    <span className="text-xs font-semibold text-slate-700">
                      {formatBreakEven(deal.breakEvenYears)}
                    </span>
                  </td>

                  <td
                    className="px-3 py-2.5 text-center"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleShortlist(p.id);
                    }}
                  >
                    <button
                      type="button"
                      aria-label={isSaved ? 'Remove from shortlist' : 'Add to shortlist'}
                      className={`rounded-lg p-1.5 transition ${
                        isSaved
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                      }`}
                    >
                      <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile compact cards */}
      <div className="space-y-2.5 md:hidden">
        {deals.map((deal, idx) => {
          const p = deal.property;
          const nums = getRowNumbers(deal, mode);
          const isSaved = shortlistIds.has(p.id);
          const addressLabel = p.address?.trim() ? p.address : '(Missing address)';

          return (
            <div
              key={p.id}
              onClick={() => onSelect(p.id)}
              className={`cursor-pointer rounded-xl border bg-white p-3.5 shadow-xs transition active:scale-[0.99] ${
                deal.sanity.hasCritical
                  ? 'border-amber-300 bg-amber-50/40'
                  : deal.hasNegativeGrossSpread
                    ? 'border-rose-200 bg-rose-50/25'
                    : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                      #{idx + 1}
                    </span>
                    <span
                      className={`truncate text-sm font-bold ${
                        p.address?.trim() ? 'text-slate-900' : 'italic text-amber-800'
                      }`}
                    >
                      {addressLabel}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {p.city ?? '—'}, {p.state ?? '—'} {p.zip ?? '—'} · {p.beds ?? '—'}bd/
                    {p.baths ?? '—'}ba
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleShortlist(p.id);
                  }}
                  aria-label={isSaved ? 'Remove from shortlist' : 'Add to shortlist'}
                  className={`shrink-0 rounded-lg p-1.5 ${
                    isSaved
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 text-slate-400'
                  }`}
                >
                  <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
                </button>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <MetricBadge badge={deal.flipBadge} />
                <MetricBadge badge={deal.rentBadge} />
                <SanityChip sanity={deal.sanity} />
                {deal.hasNegativeGrossSpread && <NegativeSpreadBadge />}
                {p.is_demo_dirty && (
                  <span className="rounded border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                    Demo Dirty
                  </span>
                )}
                {deal.overridesApplied.length > 0 && (
                  <span className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                    User-edited
                  </span>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs tabular-nums">
                <div>
                  <span className="text-slate-400">Cost </span>
                  <span className="font-semibold text-slate-900">
                    {formatCompactCurrency(nums.cost)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Profit </span>
                  <span
                    className={`font-semibold ${
                      nums.profit === null
                        ? 'text-slate-400'
                        : nums.profit < 0
                          ? 'text-rose-600'
                          : 'text-emerald-700'
                    }`}
                  >
                    {formatCompactCurrency(nums.profit)}
                  </span>
                </div>
                <div className="flex items-center gap-0.5 text-slate-600">
                  <span className="font-medium">{formatBreakEven(deal.breakEvenYears)}</span>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
