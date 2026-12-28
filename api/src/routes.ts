import { Router, type Request, type Response } from 'express';
import {
  DEFAULT_ASSUMPTIONS,
  type OverrideMap,
  type PropertyOverride,
  type PropertyRecord,
  type UnderwritingAssumptions,
} from '@deallens/shared';
import { requireAuth, type AuthedRequest } from './auth.js';
import { createAnonClient, createUserClient } from './supabase.js';

export const apiRouter = Router();

function sanitizeAssumptions(raw: unknown): Partial<UnderwritingAssumptions> {
  if (!raw || typeof raw !== 'object') return {};
  const input = raw as Record<string, unknown>;
  const out: Partial<UnderwritingAssumptions> = {};

  const numKeys: (keyof UnderwritingAssumptions)[] = [
    'repair_contingency_pct',
    'arv_shock_pct',
    'rent_shock_pct',
    'horizon_years',
    'buy_closing_pct',
    'sell_closing_pct',
    'flip_hold_cost_pct',
    'flip_hold_months',
    'rent_opex_pct',
    'rent_down_payment_pct',
    'rent_interest_rate_pct',
    'rent_loan_term_years',
    'flip_down_payment_pct',
    'flip_interest_rate_pct',
    'flip_origination_points',
  ];

  for (const key of numKeys) {
    const val = input[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      (out as Record<string, unknown>)[key] = val;
    }
  }
  if (typeof input.use_financing === 'boolean') {
    out.use_financing = input.use_financing;
  }
  return out;
}

function sanitizeOverride(raw: unknown): PropertyOverride {
  if (!raw || typeof raw !== 'object') return {};
  const input = raw as Record<string, unknown>;
  const out: PropertyOverride = {};

  const strKeys: (keyof PropertyOverride)[] = ['address', 'city', 'state', 'zip'];
  for (const key of strKeys) {
    const val = input[key];
    if (val === null || typeof val === 'string') {
      (out as Record<string, unknown>)[key] = val;
    }
  }

  const numKeys: (keyof PropertyOverride)[] = [
    'list_price',
    'arv_estimate',
    'repair_estimate',
    'rent_estimate_monthly',
  ];
  for (const key of numKeys) {
    const val = input[key];
    if (val === null || (typeof val === 'number' && Number.isFinite(val))) {
      (out as Record<string, unknown>)[key] = val;
    }
  }
  return out;
}

// Health check
apiRouter.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'deallens-api',
    timestamp: new Date().toISOString(),
  });
});

// Auth endpoints
apiRouter.post('/auth/login', async (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const supabase = createAnonClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session || !data.user) {
    res.status(401).json({ error: error?.message ?? 'Invalid credentials.' });
    return;
  }

  res.json({
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
    user: { id: data.user.id, email: data.user.email },
  });
});

apiRouter.post('/auth/signup', async (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || password.length < 6) {
    res.status(400).json({ error: 'Valid email and password (min 6 chars) are required.' });
    return;
  }

  const supabase = createAnonClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) {
    res.status(400).json({ error: error.message });
    return;
  }

  res.status(201).json({
    accessToken: data.session?.access_token ?? null,
    refreshToken: data.session?.refresh_token ?? null,
    user: data.user ? { id: data.user.id, email: data.user.email } : null,
    needsEmailConfirm: !data.session,
  });
});

apiRouter.post('/auth/refresh', async (req: Request, res: Response) => {
  const refreshToken =
    typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
  if (!refreshToken) {
    res.status(400).json({ error: 'Refresh token is required.' });
    return;
  }

  const supabase = createAnonClient();
  const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
  if (error || !data.session || !data.user) {
    res.status(401).json({ error: 'Session refresh failed.' });
    return;
  }

  res.json({
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
    user: { id: data.user.id, email: data.user.email },
  });
});

apiRouter.get('/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({
    user: { id: req.userId, email: req.userEmail },
  });
});

// Workspace bootstrap (properties + user's persisted shortlist, assumptions, overrides)
apiRouter.get('/workspace', requireAuth, async (req: AuthedRequest, res: Response) => {
  const supabase = createUserClient(req.accessToken as string);

  const [propsRes, shortlistRes, assumptionsRes, overridesRes] = await Promise.all([
    supabase.from('properties').select('*').order('id', { ascending: true }),
    supabase.from('shortlists').select('property_id').eq('user_id', req.userId as string),
    supabase
      .from('user_assumptions')
      .select('settings')
      .eq('user_id', req.userId as string)
      .maybeSingle(),
    supabase
      .from('property_overrides')
      .select('property_id, overrides')
      .eq('user_id', req.userId as string),
  ]);

  if (propsRes.error) {
    res.status(500).json({ error: propsRes.error.message });
    return;
  }
  if (shortlistRes.error) {
    res.status(500).json({ error: shortlistRes.error.message });
    return;
  }
  if (assumptionsRes.error) {
    res.status(500).json({ error: assumptionsRes.error.message });
    return;
  }
  if (overridesRes.error) {
    res.status(500).json({ error: overridesRes.error.message });
    return;
  }

  const properties: PropertyRecord[] = (propsRes.data ?? []).map((row) => ({
    ...row,
    beds: row.beds === null ? null : Number(row.beds),
    baths: row.baths === null ? null : Number(row.baths),
    sqft: row.sqft === null ? null : Number(row.sqft),
    lot_sqft: row.lot_sqft === null ? null : Number(row.lot_sqft),
    list_price: row.list_price === null ? null : Number(row.list_price),
    arv_estimate: row.arv_estimate === null ? null : Number(row.arv_estimate),
    repair_estimate: row.repair_estimate === null ? null : Number(row.repair_estimate),
    rent_estimate_monthly:
      row.rent_estimate_monthly === null ? null : Number(row.rent_estimate_monthly),
  }));

  const shortlistIds = (shortlistRes.data ?? []).map((r) => r.property_id as string);
  const assumptions: UnderwritingAssumptions = {
    ...DEFAULT_ASSUMPTIONS,
    ...sanitizeAssumptions(assumptionsRes.data?.settings),
  };

  const overrides: OverrideMap = {};
  for (const row of overridesRes.data ?? []) {
    overrides[row.property_id as string] = sanitizeOverride(row.overrides);
  }

  res.json({ properties, shortlistIds, assumptions, overrides });
});

// Shortlist CRUD
apiRouter.put('/shortlist/:propertyId', requireAuth, async (req: AuthedRequest, res: Response) => {
  const propertyId = String(req.params.propertyId ?? '').trim();
  if (!propertyId) {
    res.status(400).json({ error: 'Property ID is required.' });
    return;
  }

  const supabase = createUserClient(req.accessToken as string);
  const { error } = await supabase
    .from('shortlists')
    .upsert({ user_id: req.userId as string, property_id: propertyId });

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }
  res.json({ ok: true, propertyId });
});

apiRouter.delete('/shortlist/:propertyId', requireAuth, async (req: AuthedRequest, res: Response) => {
  const propertyId = String(req.params.propertyId ?? '').trim();
  const supabase = createUserClient(req.accessToken as string);
  const { error } = await supabase
    .from('shortlists')
    .delete()
    .eq('user_id', req.userId as string)
    .eq('property_id', propertyId);

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }
  res.json({ ok: true, propertyId });
});

// Global assumptions CRUD
apiRouter.put('/assumptions', requireAuth, async (req: AuthedRequest, res: Response) => {
  const settings: UnderwritingAssumptions = {
    ...DEFAULT_ASSUMPTIONS,
    ...sanitizeAssumptions(req.body?.settings ?? req.body),
  };

  const supabase = createUserClient(req.accessToken as string);
  const { error } = await supabase.from('user_assumptions').upsert({
    user_id: req.userId as string,
    settings,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }
  res.json({ ok: true, assumptions: settings });
});

apiRouter.delete('/assumptions', requireAuth, async (req: AuthedRequest, res: Response) => {
  const supabase = createUserClient(req.accessToken as string);
  const { error } = await supabase
    .from('user_assumptions')
    .delete()
    .eq('user_id', req.userId as string);

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }
  res.json({ ok: true, assumptions: DEFAULT_ASSUMPTIONS });
});

// Per-property estimate & data-fix overrides CRUD
apiRouter.put('/overrides/:propertyId', requireAuth, async (req: AuthedRequest, res: Response) => {
  const propertyId = String(req.params.propertyId ?? '').trim();
  if (!propertyId) {
    res.status(400).json({ error: 'Property ID is required.' });
    return;
  }

  const overrides = sanitizeOverride(req.body?.overrides ?? req.body);
  const supabase = createUserClient(req.accessToken as string);
  const { error } = await supabase.from('property_overrides').upsert({
    user_id: req.userId as string,
    property_id: propertyId,
    overrides,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }
  res.json({ ok: true, propertyId, overrides });
});

apiRouter.delete('/overrides/:propertyId', requireAuth, async (req: AuthedRequest, res: Response) => {
  const propertyId = String(req.params.propertyId ?? '').trim();
  const supabase = createUserClient(req.accessToken as string);
  const { error } = await supabase
    .from('property_overrides')
    .delete()
    .eq('user_id', req.userId as string)
    .eq('property_id', propertyId);

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }
  res.json({ ok: true, propertyId });
});
