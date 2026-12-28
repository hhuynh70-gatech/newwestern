import type { FilterCriteria } from '@deallens/shared';
import { RotateCcw, Search } from 'lucide-react';

interface FilterBarProps {
  filters: FilterCriteria;
  cities: string[];
  propertyTypes: string[];
  pendingCount: number;
  onChange: (next: FilterCriteria) => void;
  onReset: () => void;
}

export function FilterBar({
  filters,
  cities,
  propertyTypes,
  pendingCount,
  onChange,
  onReset,
}: FilterBarProps) {
  const hasActiveFilter =
    filters.search.trim() !== '' ||
    filters.city !== 'All' ||
    filters.propertyType !== 'All' ||
    filters.showPending ||
    filters.maxAllInCost !== null ||
    filters.greenFlipOnly ||
    filters.greenRentOnly ||
    filters.shortlistOnly;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
        <div className="relative lg:col-span-4">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Search address, ID, city, ZIP, source..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={filters.city}
          onChange={(e) => onChange({ ...filters, city: e.target.value })}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none lg:col-span-2"
        >
          <option value="All">All Cities</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={filters.propertyType}
          onChange={(e) => onChange({ ...filters, propertyType: e.target.value })}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none lg:col-span-2"
        >
          <option value="All">All Types</option>
          {propertyTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={filters.maxAllInCost ?? ''}
          onChange={(e) =>
            onChange({
              ...filters,
              maxAllInCost: e.target.value ? Number(e.target.value) : null,
            })
          }
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none lg:col-span-2"
        >
          <option value="">Any All-In Cost</option>
          <option value="150000">≤ $150k</option>
          <option value="250000">≤ $250k</option>
          <option value="350000">≤ $350k</option>
          <option value="450000">≤ $450k</option>
        </select>

        <div className="flex items-center justify-end lg:col-span-2">
          <button
            type="button"
            disabled={!hasActiveFilter}
            onClick={onReset}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onChange({ ...filters, greenFlipOnly: !filters.greenFlipOnly })}
          className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
            filters.greenFlipOnly
              ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          Green Flip (≥15%)
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...filters, greenRentOnly: !filters.greenRentOnly })}
          className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
            filters.greenRentOnly
              ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          Green Rent (≥7%)
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...filters, showPending: !filters.showPending })}
          className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
            filters.showPending
              ? 'border-slate-800 bg-slate-900 text-white'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          Show Pending ({pendingCount})
        </button>
      </div>
    </div>
  );
}
