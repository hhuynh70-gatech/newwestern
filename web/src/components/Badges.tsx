import type { BadgeTone, SanityReport, StrategyBadge } from '@deallens/shared';
import { AlertTriangle, CheckCircle2, ShieldAlert, TrendingDown } from 'lucide-react';

const TONE_CLASSES: Record<BadgeTone, string> = {
  green: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-100 text-amber-800 border-amber-200',
  red: 'bg-rose-100 text-rose-800 border-rose-200',
  gray: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function MetricBadge({ badge }: { badge: StrategyBadge }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${TONE_CLASSES[badge.tone]}`}
    >
      {badge.label}
    </span>
  );
}

export function NegativeSpreadBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700">
      <TrendingDown className="h-3 w-3" />
      Negative Spread
    </span>
  );
}

export function SanityChip({ sanity }: { sanity: SanityReport }) {
  if (sanity.hasCritical) {
    const summary = sanity.criticalIssues.map((i) => i.reason ?? i.label).join(' • ');
    return (
      <span
        title={summary}
        className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900"
      >
        <ShieldAlert className="h-3 w-3 shrink-0" />
        Needs Check ({sanity.issues.length})
      </span>
    );
  }

  if (sanity.hasWarning) {
    const summary = sanity.softWarnings.map((i) => i.reason ?? i.label).join(' • ');
    return (
      <span
        title={summary}
        className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800"
      >
        <AlertTriangle className="h-3 w-3 shrink-0" />
        {sanity.softWarnings.length} flag{sanity.softWarnings.length === 1 ? '' : 's'}
      </span>
    );
  }

  return (
    <span
      title="All local data sanity checks passed"
      className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700"
    >
      <CheckCircle2 className="h-3 w-3 shrink-0" />
      Verified
    </span>
  );
}
