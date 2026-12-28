import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ASSUMPTIONS,
  DEFAULT_FILTERS,
  DIRTY_DEMO_PROPERTIES,
  evaluateDeal,
  filterDeals,
  sortDeals,
  type PropertyRecord,
} from '../src/domain/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const seedPath = path.resolve(
  __dirname,
  '../../intern-build-challenge-main/data/properties.json',
);
const seedProperties = JSON.parse(fs.readFileSync(seedPath, 'utf8')) as PropertyRecord[];

describe('filtering & ranking against real 30-row seed data', () => {
  it('hides the 5 Pending listings by default and shows all 30 when toggled', () => {
    const evaluated = seedProperties.map((p) => evaluateDeal(p, DEFAULT_ASSUMPTIONS));
    const hiddenPending = filterDeals(evaluated, DEFAULT_FILTERS, new Set());
    expect(hiddenPending).toHaveLength(25);

    const withPending = filterDeals(
      evaluated,
      { ...DEFAULT_FILTERS, showPending: true },
      new Set(),
    );
    expect(withPending).toHaveLength(30);
  });

  it('pins negative-spread (P010, P014) below valid deals and critical-missing (D001, D003) at the very bottom', () => {
    const evaluated = [...seedProperties, ...DIRTY_DEMO_PROPERTIES].map((p) =>
      evaluateDeal(p, DEFAULT_ASSUMPTIONS),
    );
    const active = filterDeals(evaluated, DEFAULT_FILTERS, new Set());
    const sorted = sortDeals(active, 'all');

    const lastTwoIds = sorted.slice(-2).map((d) => d.property.id).sort();
    expect(lastTwoIds).toEqual(['D001', 'D003']);

    // Just above critical-missing should be the 2 negative gross-spread deals (P010, P014) and D002 (wait: D002 has ARV < list -> neg spread too!)
    const negIds = sorted
      .slice(-5, -2)
      .map((d) => d.property.id)
      .sort();
    expect(negIds).toEqual(['D002', 'P010', 'P014']);

    // Valid deals above them should be descending by yield
    const cleanSlice = sorted.slice(0, -5);
    for (let i = 1; i < cleanSlice.length; i++) {
      expect(cleanSlice[i - 1].primaryYieldPct!).toBeGreaterThanOrEqual(
        cleanSlice[i].primaryYieldPct!,
      );
    }
  });

  it('filters by shortlistOnly even if a shortlisted property is Pending', () => {
    const evaluated = seedProperties.map((p) => evaluateDeal(p, DEFAULT_ASSUMPTIONS));
    const pendingId = seedProperties.find((p) => p.status === 'Pending')!.id;
    const result = filterDeals(
      evaluated,
      { ...DEFAULT_FILTERS, shortlistOnly: true },
      new Set([pendingId]),
    );
    expect(result.map((d) => d.property.id)).toEqual([pendingId]);
  });
});
