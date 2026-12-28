import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_ASSUMPTIONS,
  DEFAULT_FILTERS,
  DIRTY_DEMO_PROPERTIES,
  evaluateDeal,
  filterDeals,
  sortDeals,
  type FilterCriteria,
  type OverrideMap,
  type PropertyOverride,
  type PropertyRecord,
  type StrategyMode,
  type UnderwritingAssumptions,
} from '@deallens/shared';
import {
  AlertTriangle,
  Bookmark,
  Building2,
  FlaskConical,
  LogOut,
  SlidersHorizontal,
} from 'lucide-react';
import { AssumptionsPanel } from './components/AssumptionsPanel';
import { AuthScreen } from './components/AuthScreen';
import { DealDetailDrawer } from './components/DealDetailDrawer';
import { DealList } from './components/DealList';
import { FilterBar } from './components/FilterBar';
import { api, loadSession, saveSession, type StoredSession } from './lib/api';

export default function App() {
  const [session, setSession] = useState<StoredSession | null>(() => loadSession());
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [shortlistIds, setShortlistIds] = useState<Set<string>>(new Set());
  const [assumptions, setAssumptions] = useState<UnderwritingAssumptions>(DEFAULT_ASSUMPTIONS);
  const [overrides, setOverrides] = useState<OverrideMap>({});
  const [loading, setLoading] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [mode, setMode] = useState<StrategyMode>('all');
  const [simulateDirty, setSimulateDirty] = useState(false);
  const [filters, setFilters] = useState<FilterCriteria>(DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [assumptionsOpen, setAssumptionsOpen] = useState(false);
  const [savingAssumptions, setSavingAssumptions] = useState(false);
  const [savingOverride, setSavingOverride] = useState(false);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }

  function handleSignOut() {
    saveSession(null);
    setSession(null);
    setProperties([]);
    setShortlistIds(new Set());
    setOverrides({});
    setSelectedId(null);
  }

  async function withFreshSession<T>(fn: (token: string) => Promise<T>): Promise<T> {
    if (!session) throw new Error('Not authenticated.');
    try {
      return await fn(session.accessToken);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401 && session.refreshToken) {
        const refreshed = await api.refresh(session.refreshToken);
        saveSession(refreshed);
        setSession(refreshed);
        return await fn(refreshed.accessToken);
      }
      throw err;
    }
  }

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setBannerError(null);
      try {
        const data = await withFreshSession((token) => api.getWorkspace(token));
        if (cancelled) return;
        setProperties(data.properties);
        setShortlistIds(new Set(data.shortlistIds));
        setAssumptions(data.assumptions);
        setOverrides(data.overrides);
      } catch (err) {
        if (cancelled) return;
        const status = (err as { status?: number }).status;
        if (status === 401) {
          handleSignOut();
          return;
        }
        setBannerError(
          err instanceof Error ? err.message : 'Unable to reach the backend API.',
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user.id]);

  const combinedProperties = useMemo(() => {
    return simulateDirty ? [...properties, ...DIRTY_DEMO_PROPERTIES] : properties;
  }, [properties, simulateDirty]);

  const evaluatedDeals = useMemo(() => {
    return combinedProperties.map((p) => evaluateDeal(p, assumptions, overrides[p.id]));
  }, [combinedProperties, assumptions, overrides]);

  const cities = useMemo(() => {
    const set = new Set<string>();
    for (const p of combinedProperties) {
      if (p.city) set.add(p.city);
    }
    return [...set].sort();
  }, [combinedProperties]);

  const propertyTypes = useMemo(() => {
    const set = new Set<string>();
    for (const p of combinedProperties) {
      if (p.property_type) set.add(p.property_type);
    }
    return [...set].sort();
  }, [combinedProperties]);

  const pendingCount = useMemo(
    () => combinedProperties.filter((p) => p.status === 'Pending').length,
    [combinedProperties],
  );

  const visibleDeals = useMemo(() => {
    const filtered = filterDeals(evaluatedDeals, filters, shortlistIds);
    return sortDeals(filtered, mode);
  }, [evaluatedDeals, filters, shortlistIds, mode]);

  const selectedDeal = useMemo(
    () => evaluatedDeals.find((d) => d.property.id === selectedId) ?? null,
    [evaluatedDeals, selectedId],
  );

  const stats = useMemo(() => {
    const greenFlip = visibleDeals.filter((d) => d.flipBadge.tone === 'green').length;
    const greenRent = visibleDeals.filter((d) => d.rentBadge.tone === 'green').length;
    const flagged = visibleDeals.filter((d) => !d.sanity.isClean).length;
    return { greenFlip, greenRent, flagged };
  }, [visibleDeals]);

  async function handleToggleShortlist(propertyId: string) {
    const wasSaved = shortlistIds.has(propertyId);
    const next = new Set(shortlistIds);
    if (wasSaved) next.delete(propertyId);
    else next.add(propertyId);
    setShortlistIds(next);

    try {
      await withFreshSession((token) =>
        wasSaved ? api.removeShortlist(token, propertyId) : api.addShortlist(token, propertyId),
      );
      showToast(wasSaved ? 'Removed from shortlist' : 'Added to shortlist');
    } catch (err) {
      setShortlistIds(shortlistIds);
      setBannerError(err instanceof Error ? err.message : 'Failed to update shortlist.');
    }
  }

  async function handleSaveAssumptions() {
    setSavingAssumptions(true);
    try {
      const res = await withFreshSession((token) => api.saveAssumptions(token, assumptions));
      setAssumptions(res.assumptions);
      showToast('Assumptions saved');
      setAssumptionsOpen(false);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to save assumptions.');
    } finally {
      setSavingAssumptions(false);
    }
  }

  async function handleResetAssumptions() {
    setSavingAssumptions(true);
    try {
      const res = await withFreshSession((token) => api.resetAssumptions(token));
      setAssumptions(res.assumptions);
      showToast('Reset to default assumptions');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to reset assumptions.');
    } finally {
      setSavingAssumptions(false);
    }
  }

  async function handleSaveOverride(propertyId: string, override: PropertyOverride) {
    setSavingOverride(true);
    try {
      const res = await withFreshSession((token) =>
        api.saveOverride(token, propertyId, override),
      );
      setOverrides((prev) => ({ ...prev, [propertyId]: res.overrides }));
      showToast('Saved changes & re-checked data');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to save override.');
    } finally {
      setSavingOverride(false);
    }
  }

  async function handleResetOverride(propertyId: string) {
    setSavingOverride(true);
    try {
      await withFreshSession((token) => api.resetOverride(token, propertyId));
      setOverrides((prev) => {
        const copy = { ...prev };
        delete copy[propertyId];
        return copy;
      });
      showToast('Reverted to original estimate');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to reset override.');
    } finally {
      setSavingOverride(false);
    }
  }

  if (!session) {
    return (
      <AuthScreen
        onAuthenticated={(s) => {
          saveSession(s);
          setSession(s);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-slate-900">DealLens</span>
              <span className="ml-2 hidden text-[11px] text-slate-400 sm:inline">
                {session.user.email}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Strategy Toggle */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
              {(['all', 'flip', 'rent'] as StrategyMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-md px-2.5 py-1 capitalize transition ${
                    mode === m
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {m === 'all' ? 'All' : m === 'flip' ? 'Flip' : 'Rent'}
                </button>
              ))}
            </div>

            {/* Demo Dirty Data Toggle */}
            <button
              type="button"
              onClick={() => setSimulateDirty((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                simulateDirty
                  ? 'border-violet-300 bg-violet-100 text-violet-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Simulate Dirty Data</span> (3)
            </button>

            {/* Assumptions */}
            <button
              type="button"
              onClick={() => setAssumptionsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Assumptions</span>
            </button>

            {/* Shortlist Pill */}
            <button
              type="button"
              onClick={() =>
                setFilters((f) => ({ ...f, shortlistOnly: !f.shortlistOnly }))
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition tabular-nums ${
                filters.shortlistOnly
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Bookmark
                className="h-3.5 w-3.5"
                fill={filters.shortlistOnly ? 'currentColor' : 'none'}
              />
              Shortlist ({shortlistIds.size} / 3)
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-4 px-4 pt-5 sm:px-6">
        {bannerError && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{bannerError}</span>
          </div>
        )}

        {/* Quick Context Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              {filters.shortlistOnly ? 'Your Shortlist' : 'Ranked Deal Inbox'}
            </h1>
            <p className="text-xs text-slate-500">
              {assumptions.use_financing ? 'Financed (Cash-on-Cash)' : 'All-Cash (ROI / Cap)'} ·{' '}
              +{assumptions.repair_contingency_pct}% repair buffer · {assumptions.horizon_years}
              -yr horizon · Sorted by{' '}
              {mode === 'all'
                ? 'highest horizon yield'
                : mode === 'flip'
                  ? 'Flip ROI'
                  : 'Rent yield'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
            <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700">
              {visibleDeals.length} shown
            </span>
            <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
              {stats.greenFlip} strong flip
            </span>
            <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
              {stats.greenRent} strong rent
            </span>
            {stats.flagged > 0 && (
              <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                {stats.flagged} flagged
              </span>
            )}
          </div>
        </div>

        <FilterBar
          filters={filters}
          cities={cities}
          propertyTypes={propertyTypes}
          pendingCount={pendingCount}
          onChange={setFilters}
          onReset={() => setFilters(DEFAULT_FILTERS)}
        />

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center text-sm text-slate-500">
            Loading listings from Supabase...
          </div>
        ) : (
          <DealList
            deals={visibleDeals}
            mode={mode}
            shortlistIds={shortlistIds}
            onSelect={setSelectedId}
            onToggleShortlist={handleToggleShortlist}
          />
        )}

        <p className="pt-2 text-center text-[11px] text-slate-400">
          Synthetic seed data from the New Western Build Challenge. ARV, repair, and rent are
          estimates—click any row to inspect the formula, edit inputs, or check data sanity.
        </p>
      </main>

      <AssumptionsPanel
        open={assumptionsOpen}
        assumptions={assumptions}
        saving={savingAssumptions}
        onChange={setAssumptions}
        onSave={handleSaveAssumptions}
        onReset={handleResetAssumptions}
        onClose={() => setAssumptionsOpen(false)}
      />

      <DealDetailDrawer
        deal={selectedDeal}
        assumptions={assumptions}
        isShortlisted={selectedDeal ? shortlistIds.has(selectedDeal.property.id) : false}
        savingOverride={savingOverride}
        onToggleShortlist={handleToggleShortlist}
        onSaveOverride={handleSaveOverride}
        onResetOverride={handleResetOverride}
        onClose={() => setSelectedId(null)}
      />

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
