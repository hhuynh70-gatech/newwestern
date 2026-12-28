import { useEffect, useState } from 'react';
import type {
  DealEvaluation,
  PropertyOverride,
  UnderwritingAssumptions,
} from '@deallens/shared';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  RotateCcw,
  Save,
  ShieldAlert,
  X,
} from 'lucide-react';
import { formatBreakEven, formatCurrency, formatPct } from '../lib/format';
import { MetricBadge, NegativeSpreadBadge, SanityChip } from './Badges';

interface DealDetailDrawerProps {
  deal: DealEvaluation | null;
  assumptions: UnderwritingAssumptions;
  isShortlisted: boolean;
  savingOverride: boolean;
  onToggleShortlist: (id: string) => void;
  onSaveOverride: (id: string, override: PropertyOverride) => void;
  onResetOverride: (id: string) => void;
  onClose: () => void;
}

function parseNullableNumber(val: string): number | null {
  const trimmed = val.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function LineItem({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: 'pos' | 'neg' | 'bold';
}) {
  const valueClass =
    highlight === 'pos'
      ? 'font-bold text-emerald-700'
      : highlight === 'neg'
        ? 'font-bold text-rose-600'
        : highlight === 'bold'
          ? 'font-bold text-slate-900'
          : 'font-medium text-slate-700';
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-slate-500">{label}</span>
      <span className={`tabular-nums ${valueClass}`}>{value}</span>
    </div>
  );
}

export function DealDetailDrawer({
  deal,
  assumptions,
  isShortlisted,
  savingOverride,
  onToggleShortlist,
  onSaveOverride,
  onResetOverride,
  onClose,
}: DealDetailDrawerProps) {
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [zip, setZip] = useState('');
  const [listPrice, setListPrice] = useState('');
  const [arv, setArv] = useState('');
  const [repair, setRepair] = useState('');
  const [rent, setRent] = useState('');

  useEffect(() => {
    if (!deal) return;
    const p = deal.property;
    setAddress(p.address ?? '');
    setCity(p.city ?? '');
    setStateCode(p.state ?? '');
    setZip(p.zip ?? '');
    setListPrice(p.list_price === null ? '' : String(p.list_price));
    setArv(p.arv_estimate === null ? '' : String(p.arv_estimate));
    setRepair(p.repair_estimate === null ? '' : String(p.repair_estimate));
    setRent(p.rent_estimate_monthly === null ? '' : String(p.rent_estimate_monthly));
  }, [deal?.property.id, deal?.property]);

  if (!deal) return null;
  const p = deal.property;

  function handleSaveFixes() {
    if (!deal) return;
    const nextOverride: PropertyOverride = {
      address: address.trim(),
      city: city.trim(),
      state: stateCode.trim().toUpperCase(),
      zip: zip.trim(),
      list_price: parseNullableNumber(listPrice),
      arv_estimate: parseNullableNumber(arv),
      repair_estimate: parseNullableNumber(repair),
      rent_estimate_monthly: parseNullableNumber(rent),
    };
    onSaveOverride(deal.property.id, nextOverride);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2
                className={`text-base font-bold ${
                  p.address?.trim() ? 'text-slate-900' : 'italic text-amber-800'
                }`}
              >
                {p.address?.trim() || '(Missing address)'}
              </h2>
              <span className="font-mono text-xs text-slate-400">{p.id}</span>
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
            <p className="mt-0.5 text-xs text-slate-500">
              {p.city ?? '—'}, {p.state ?? '—'} {p.zip ?? '—'} · {p.property_type ?? '—'} ·{' '}
              {p.beds ?? '—'}bd/{p.baths ?? '—'}ba · {p.sqft?.toLocaleString() ?? '—'} sqft ·
              Built {p.year_built ?? '—'} · {p.source ?? '—'}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <MetricBadge badge={deal.flipBadge} />
              <MetricBadge badge={deal.rentBadge} />
              <SanityChip sanity={deal.sanity} />
              {deal.hasNegativeGrossSpread && <NegativeSpreadBadge />}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* Gross Spread Callout */}
          <div
            className={`rounded-xl border p-3.5 text-xs ${
              deal.hasNegativeGrossSpread
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold">Gross Spread (before fees): </span>
                <span className="font-mono font-bold tabular-nums">
                  {formatCurrency(deal.grossSpread)}
                </span>
                {deal.allInPctOfArv !== null && (
                  <span className="ml-2 text-[11px] opacity-80">
                    ({(deal.allInPctOfArv * 100).toFixed(1)}% of ARV)
                  </span>
                )}
              </div>
              <div>
                <span className="font-semibold">
                  {assumptions.horizon_years}-yr Rent vs. Flip:{' '}
                </span>
                <span className="font-bold tabular-nums">
                  {deal.rentBeatsFlipInHorizon === null
                    ? '—'
                    : deal.rentBeatsFlipInHorizon
                      ? `Rent wins (${formatBreakEven(deal.breakEvenYears)} break-even)`
                      : `Flip wins (${formatBreakEven(deal.breakEvenYears)} break-even)`}
                </span>
              </div>
            </div>
            {deal.hasNegativeGrossSpread && (
              <p className="mt-1.5 text-[11px] leading-relaxed">
                Purchase price plus repair estimate exceeds estimated ARV even before closing,
                holding, or selling costs.
              </p>
            )}
          </div>

          {/* Base vs. Stressed Comparison */}
          <section>
            <h3 className="mb-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Base vs. Stressed (+{assumptions.repair_contingency_pct}% Repair Contingency
              {assumptions.arv_shock_pct !== 0 ? `, ${assumptions.arv_shock_pct}% ARV` : ''}
              {assumptions.rent_shock_pct !== 0 ? `, ${assumptions.rent_shock_pct}% Rent` : ''})
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] font-bold text-slate-500 uppercase">
                  Fix &amp; Flip ({assumptions.use_financing ? 'CoC' : 'All-Cash ROI'})
                </p>
                <div className="mt-2 space-y-1">
                  <LineItem
                    label="Base"
                    value={
                      deal.flipBase
                        ? `${formatPct(deal.flipBase.roiPct)} (${formatCurrency(deal.flipBase.netProfit)})`
                        : '—'
                    }
                  />
                  <LineItem
                    label="Stressed (Ranked)"
                    value={
                      deal.flipStressed
                        ? `${formatPct(deal.flipStressed.roiPct)} (${formatCurrency(deal.flipStressed.netProfit)})`
                        : '—'
                    }
                    highlight={
                      !deal.flipStressed
                        ? undefined
                        : deal.flipStressed.netProfit >= 0
                          ? 'pos'
                          : 'neg'
                    }
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] font-bold text-slate-500 uppercase">
                  Buy &amp; Hold ({assumptions.use_financing ? 'CoC' : 'Cap Rate'})
                </p>
                <div className="mt-2 space-y-1">
                  <LineItem
                    label="Base / yr"
                    value={
                      deal.rentBase
                        ? `${formatPct(deal.rentBase.yieldPct)} (${formatCurrency(deal.rentBase.annualProfit)})`
                        : '—'
                    }
                  />
                  <LineItem
                    label="Stressed / yr"
                    value={
                      deal.rentStressed
                        ? `${formatPct(deal.rentStressed.yieldPct)} (${formatCurrency(deal.rentStressed.annualProfit)})`
                        : '—'
                    }
                    highlight={
                      !deal.rentStressed
                        ? undefined
                        : deal.rentStressed.annualProfit >= 0
                          ? 'pos'
                          : 'neg'
                    }
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Inline Formula Breakdown */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
              <h4 className="mb-2 text-xs font-bold text-slate-800">Flip Formula Breakdown</h4>
              {deal.flipStressed ? (
                <>
                  <LineItem label="List Price" value={formatCurrency(p.list_price)} />
                  <LineItem
                    label={`Repairs (+${assumptions.repair_contingency_pct}%)`}
                    value={formatCurrency(deal.flipStressed.effectiveRepair)}
                  />
                  <LineItem
                    label={`Buy Closing (${assumptions.buy_closing_pct}%)`}
                    value={formatCurrency(deal.flipStressed.buyClose)}
                  />
                  <LineItem
                    label={`Hold Cost (${assumptions.flip_hold_months} mo)`}
                    value={formatCurrency(deal.flipStressed.holdCost)}
                  />
                  <LineItem
                    label={`Sell / Agent (${assumptions.sell_closing_pct}%)`}
                    value={formatCurrency(deal.flipStressed.sellCost)}
                  />
                  {assumptions.use_financing && (
                    <>
                      <LineItem
                        label={`Loan (${100 - assumptions.flip_down_payment_pct}% + rehab)`}
                        value={formatCurrency(deal.flipStressed.loanAmount)}
                      />
                      <LineItem
                        label="Origination + Interest"
                        value={formatCurrency(
                          deal.flipStressed.originationFee + deal.flipStressed.interestCost,
                        )}
                      />
                    </>
                  )}
                  <div className="my-1.5 border-t border-slate-200" />
                  <LineItem
                    label={assumptions.use_financing ? 'Cash Invested' : 'Total Cost'}
                    value={formatCurrency(deal.flipStressed.cashInvested)}
                    highlight="bold"
                  />
                  <LineItem
                    label="Effective ARV"
                    value={formatCurrency(deal.flipStressed.effectiveArv)}
                  />
                  <LineItem
                    label="Net Profit (ROI)"
                    value={`${formatCurrency(deal.flipStressed.netProfit)} (${formatPct(deal.flipStressed.roiPct)})`}
                    highlight={deal.flipStressed.netProfit >= 0 ? 'pos' : 'neg'}
                  />
                </>
              ) : (
                <p className="text-xs text-slate-400">
                  Incomplete inputs (missing list price, repair, or ARV).
                </p>
              )}
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
              <h4 className="mb-2 text-xs font-bold text-slate-800">Rent Formula Breakdown</h4>
              {deal.rentStressed ? (
                <>
                  <LineItem
                    label="Annual Gross Rent"
                    value={formatCurrency(deal.rentStressed.annualGrossRent)}
                  />
                  <LineItem
                    label={`OpEx (${assumptions.rent_opex_pct}%)`}
                    value={`-${formatCurrency(deal.rentStressed.annualOpex)}`}
                  />
                  <LineItem
                    label="Annual NOI"
                    value={formatCurrency(deal.rentStressed.annualNoi)}
                    highlight="bold"
                  />
                  {assumptions.use_financing && (
                    <>
                      <LineItem
                        label={`Debt Service (${assumptions.rent_interest_rate_pct}%)`}
                        value={`-${formatCurrency(deal.rentStressed.annualDebtService)}`}
                      />
                    </>
                  )}
                  <div className="my-1.5 border-t border-slate-200" />
                  <LineItem
                    label={assumptions.use_financing ? 'Cash Invested' : 'All-In Basis'}
                    value={formatCurrency(deal.rentStressed.cashInvested)}
                    highlight="bold"
                  />
                  <LineItem
                    label={assumptions.use_financing ? 'Annual Cash Flow' : 'Annual NOI / Cap'}
                    value={`${formatCurrency(deal.rentStressed.annualProfit)} (${formatPct(deal.rentStressed.yieldPct)})`}
                    highlight={deal.rentStressed.annualProfit >= 0 ? 'pos' : 'neg'}
                  />
                  <LineItem
                    label={`${assumptions.horizon_years}-yr Cumulative`}
                    value={formatCurrency(deal.horizonRentProfit)}
                    highlight="bold"
                  />
                </>
              ) : (
                <p className="text-xs text-slate-400">
                  Incomplete inputs (missing list price, repair, or rent estimate).
                </p>
              )}
            </div>
          </section>

          {/* In-App Estimate & Data-Fix Editor */}
          <section className="rounded-xl border border-slate-200 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-900">
                  Fix Data &amp; Override Estimates
                </h3>
                <p className="text-[11px] text-slate-500">
                  Estimates are editable—saving fixes clears yellow warnings and persists to
                  Supabase.
                </p>
              </div>
              {deal.overridesApplied.length > 0 && (
                <button
                  type="button"
                  disabled={savingOverride}
                  onClick={() => onResetOverride(p.id)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="col-span-2">
                <label className="mb-0.5 block text-[11px] font-semibold text-slate-600">
                  Street Address
                </label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="123 Main St"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[11px] font-semibold text-slate-600">
                  City
                </label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-0.5 block text-[11px] font-semibold text-slate-600">
                    State
                  </label>
                  <input
                    value={stateCode}
                    maxLength={2}
                    onChange={(e) => setStateCode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs uppercase focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-semibold text-slate-600">
                    ZIP
                  </label>
                  <input
                    value={zip}
                    onChange={(e) => setZip(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-0.5 block text-[11px] font-semibold text-slate-600">
                  List Price ($)
                </label>
                <input
                  type="number"
                  value={listPrice}
                  onChange={(e) => setListPrice(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono tabular-nums focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[11px] font-semibold text-slate-600">
                  ARV Estimate ($)
                </label>
                <input
                  type="number"
                  value={arv}
                  onChange={(e) => setArv(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono tabular-nums focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[11px] font-semibold text-slate-600">
                  Repair Estimate ($)
                </label>
                <input
                  type="number"
                  value={repair}
                  onChange={(e) => setRepair(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono tabular-nums focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[11px] font-semibold text-slate-600">
                  Monthly Rent Est. ($)
                </label>
                <input
                  type="number"
                  value={rent}
                  onChange={(e) => setRent(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono tabular-nums focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={savingOverride}
              onClick={handleSaveFixes}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {savingOverride ? 'Saving changes...' : 'Save Changes & Re-Check'}
            </button>
          </section>

          {/* Data Trust Checklist */}
          <section className="rounded-xl border border-slate-200 p-4">
            <h3 className="mb-2.5 text-xs font-bold text-slate-900">
              Data Trust Checks ({deal.sanity.checks.filter((c) => c.passed).length}/
              {deal.sanity.checks.length} passed)
            </h3>
            <div className="space-y-1.5">
              {deal.sanity.checks.map((chk) => (
                <div
                  key={chk.id}
                  className={`flex items-start justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs ${
                    chk.passed
                      ? 'bg-emerald-50/60 text-emerald-900'
                      : chk.severity === 'critical'
                        ? 'bg-amber-100/80 text-amber-950'
                        : 'bg-amber-50 text-amber-900'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {chk.passed ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : chk.severity === 'critical' ? (
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    )}
                    <div>
                      <span className="font-medium">{chk.label}</span>
                      {chk.reason && (
                        <p className="text-[11px] font-semibold opacity-90">{chk.reason}</p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] font-semibold uppercase opacity-60">
                    {chk.category}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={() => onToggleShortlist(p.id)}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition ${
              isShortlisted
                ? 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            <Bookmark className="h-4 w-4" fill={isShortlisted ? 'currentColor' : 'none'} />
            {isShortlisted ? 'Shortlisted (Remove)' : 'Add to Shortlist'}
          </button>
        </div>
      </aside>
    </div>
  );
}
