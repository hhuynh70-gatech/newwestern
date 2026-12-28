import type { UnderwritingAssumptions } from '@deallens/shared';
import { RotateCcw, Save, SlidersHorizontal, X } from 'lucide-react';

interface AssumptionsPanelProps {
  open: boolean;
  assumptions: UnderwritingAssumptions;
  saving: boolean;
  onChange: (next: UnderwritingAssumptions) => void;
  onSave: () => void;
  onReset: () => void;
  onClose: () => void;
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix: string;
  hint?: string;
  onChange: (val: number) => void;
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  suffix,
  hint,
  onChange,
}: SliderRowProps) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-700">{label}</span>
        <span className="font-mono font-semibold text-slate-900 tabular-nums">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-slate-900"
      />
      {hint && <p className="mt-0.5 text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}

export function AssumptionsPanel({
  open,
  assumptions,
  saving,
  onChange,
  onSave,
  onReset,
  onClose,
}: AssumptionsPanelProps) {
  if (!open) return null;

  const set = <K extends keyof UnderwritingAssumptions>(
    key: K,
    value: UnderwritingAssumptions[K],
  ) => onChange({ ...assumptions, [key]: value });

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-slate-700" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Assumptions &amp; Stress Tests
              </h2>
              <p className="text-[11px] text-slate-500">
                Changes re-rank every listing live. Save to persist across devices.
              </p>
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

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* Sensitivity */}
          <section className="space-y-3.5">
            <h3 className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Sensitivity &amp; Horizon
            </h3>
            <SliderRow
              label="Repair Contingency Buffer"
              value={assumptions.repair_contingency_pct}
              min={0}
              max={50}
              step={5}
              suffix="%"
              hint="Baked into ranking by default (+20% conservative buffer)."
              onChange={(v) => set('repair_contingency_pct', v)}
            />
            <SliderRow
              label="ARV Shock"
              value={assumptions.arv_shock_pct}
              min={-25}
              max={15}
              step={1}
              suffix="%"
              hint="Test resale downside (e.g. -10% lower ARV)."
              onChange={(v) => set('arv_shock_pct', v)}
            />
            <SliderRow
              label="Monthly Rent Shock"
              value={assumptions.rent_shock_pct}
              min={-25}
              max={15}
              step={1}
              suffix="%"
              onChange={(v) => set('rent_shock_pct', v)}
            />
            <SliderRow
              label="Comparison Horizon"
              value={assumptions.horizon_years}
              min={1}
              max={10}
              step={1}
              suffix=" yrs"
              hint="Rent beats Flip in 'All' sort when horizon × annual rent profit ≥ net flip profit."
              onChange={(v) => set('horizon_years', v)}
            />
          </section>

          {/* Transaction & Operating Costs */}
          <section className="space-y-3.5 border-t border-slate-100 pt-5">
            <h3 className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Transaction &amp; Operating Costs
            </h3>
            <SliderRow
              label="Buy Closing Costs"
              value={assumptions.buy_closing_pct}
              min={0}
              max={6}
              step={0.5}
              suffix="%"
              onChange={(v) => set('buy_closing_pct', v)}
            />
            <SliderRow
              label="Flip Sell / Agent Fees"
              value={assumptions.sell_closing_pct}
              min={0}
              max={12}
              step={0.5}
              suffix="%"
              onChange={(v) => set('sell_closing_pct', v)}
            />
            <SliderRow
              label="Flip Hold Cost (per 6 mo)"
              value={assumptions.flip_hold_cost_pct}
              min={0}
              max={5}
              step={0.25}
              suffix="%"
              hint="Taxes, insurance & utilities as % of list price."
              onChange={(v) => set('flip_hold_cost_pct', v)}
            />
            <SliderRow
              label="Flip Hold Duration"
              value={assumptions.flip_hold_months}
              min={2}
              max={12}
              step={1}
              suffix=" mo"
              onChange={(v) => set('flip_hold_months', v)}
            />
            <SliderRow
              label="Rental Operating Expense Ratio"
              value={assumptions.rent_opex_pct}
              min={15}
              max={60}
              step={1}
              suffix="%"
              hint="Flat rule of thumb for vacancy, mgmt, maint, taxes & insurance."
              onChange={(v) => set('rent_opex_pct', v)}
            />
          </section>

          {/* Financing Toggle */}
          <section className="space-y-3.5 border-t border-slate-100 pt-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-900">Use Financing (Cash-on-Cash)</h3>
                <p className="text-[11px] text-slate-500">
                  Off = All-Cash unlevered ROI &amp; Cap Rate.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={assumptions.use_financing}
                onClick={() => set('use_financing', !assumptions.use_financing)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition ${
                  assumptions.use_financing ? 'bg-slate-900' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                    assumptions.use_financing ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {assumptions.use_financing && (
              <div className="space-y-3.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-[11px] font-bold text-slate-500 uppercase">
                  Rental Mortgage
                </p>
                <SliderRow
                  label="Down Payment"
                  value={assumptions.rent_down_payment_pct}
                  min={5}
                  max={50}
                  step={5}
                  suffix="%"
                  onChange={(v) => set('rent_down_payment_pct', v)}
                />
                <SliderRow
                  label="Interest Rate (APR)"
                  value={assumptions.rent_interest_rate_pct}
                  min={3}
                  max={12}
                  step={0.25}
                  suffix="%"
                  onChange={(v) => set('rent_interest_rate_pct', v)}
                />
                <SliderRow
                  label="Loan Term"
                  value={assumptions.rent_loan_term_years}
                  min={15}
                  max={30}
                  step={5}
                  suffix=" yrs"
                  onChange={(v) => set('rent_loan_term_years', v)}
                />

                <p className="pt-2 text-[11px] font-bold text-slate-500 uppercase">
                  Flip Hard Money (100% rehab financed)
                </p>
                <SliderRow
                  label="Purchase Down Payment"
                  value={assumptions.flip_down_payment_pct}
                  min={0}
                  max={40}
                  step={5}
                  suffix="%"
                  onChange={(v) => set('flip_down_payment_pct', v)}
                />
                <SliderRow
                  label="Interest-Only Rate (APR)"
                  value={assumptions.flip_interest_rate_pct}
                  min={6}
                  max={18}
                  step={0.5}
                  suffix="%"
                  onChange={(v) => set('flip_interest_rate_pct', v)}
                />
                <SliderRow
                  label="Origination Points"
                  value={assumptions.flip_origination_points}
                  min={0}
                  max={5}
                  step={0.5}
                  suffix=" pts"
                  onChange={(v) => set('flip_origination_points', v)}
                />
              </div>
            )}
          </section>
        </div>

        <div className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={onReset}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Defaults
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Assumptions'}
          </button>
        </div>
      </aside>
    </div>
  );
}
