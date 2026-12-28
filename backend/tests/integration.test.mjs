/**
 * Reusable live integration test suite for the DealLens backend API.
 *
 * Usage:
 *   TEST_EMAIL=test@gmai.com TEST_PASSWORD=... npm --prefix backend run test:integration
 *
 * Optional env vars:
 *   API_URL=http://127.0.0.1:8080      (defaults to local backend)
 *   WEB_URL=http://localhost:5173      (optional frontend proxy URL to verify /api/* forwarding)
 *   SKIP_SIGNUP=true                   (set if testing against an already-created account)
 */
import assert from 'node:assert/strict';

const API = (process.env.API_URL ?? 'http://127.0.0.1:8080').replace(/\/$/, '');
const WEB = process.env.WEB_URL ? process.env.WEB_URL.replace(/\/$/, '') : 'http://localhost:5173';
const EMAIL = process.env.TEST_EMAIL ?? 'test@gmai.com';
const PASSWORD = process.env.TEST_PASSWORD;
const SKIP_SIGNUP = process.env.SKIP_SIGNUP === 'true';

if (!PASSWORD) {
  console.error('Missing TEST_PASSWORD env var.');
  console.error('Example: TEST_EMAIL=test@gmai.com TEST_PASSWORD=... npm --prefix backend run test:integration');
  process.exit(1);
}

const results = [];
async function step(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail });
    console.log(`PASS | ${name}${detail ? ` — ${detail}` : ''}`);
  } catch (err) {
    results.push({ name, ok: false, detail: err.message });
    console.log(`FAIL | ${name} — ${err.message}`);
  }
}

async function req(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });
  const text = await res.text();
  let body = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { raw: text.slice(0, 200) };
  }
  return { status: res.status, headers: res.headers, body };
}

console.log(`Testing API: ${API}`);
if (WEB) console.log(`Testing Web Proxy: ${WEB}`);
console.log(`Test Account: ${EMAIL}\n`);

// 1. Health & 404
await step(`GET /api/health (${API})`, async () => {
  const r = await req(`${API}/api/health`);
  assert.equal(r.status, 200);
  assert.equal(r.body.status, 'ok');
  return `HTTP ${r.status}`;
});

if (WEB) {
  await step(`GET /api/health via proxy (${WEB})`, async () => {
    const r = await req(`${WEB}/api/health`);
    assert.equal(r.status, 200);
    assert.equal(r.body.status, 'ok');
    return `HTTP ${r.status}`;
  });
}

await step('GET /api/nonexistent -> 404', async () => {
  const r = await req(`${API}/api/nonexistent`);
  assert.equal(r.status, 404);
  return `HTTP ${r.status}`;
});

// 2. Unauthenticated guards
await step('GET /api/auth/me (unauth -> 401)', async () => {
  const r = await req(`${API}/api/auth/me`);
  assert.equal(r.status, 401);
  return `HTTP ${r.status}`;
});

await step('GET /api/workspace (unauth -> 401)', async () => {
  const r = await req(`${API}/api/workspace`);
  assert.equal(r.status, 401);
  return `HTTP ${r.status}`;
});

await step('PUT /api/shortlist/P001 (unauth -> 401)', async () => {
  const r = await req(`${API}/api/shortlist/P001`, { method: 'PUT' });
  assert.equal(r.status, 401);
  return `HTTP ${r.status}`;
});

// 3. Signup (optional)
if (!SKIP_SIGNUP) {
  await step(`POST /api/auth/signup (${EMAIL})`, async () => {
    const r = await req(`${API}/api/auth/signup`, {
      method: 'POST',
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    });
    if (r.status === 201) {
      return r.body.needsEmailConfirm
        ? 'HTTP 201 (created — awaiting email confirmation)'
        : 'HTTP 201 (created with active session)';
    }
    if (r.status === 400 && /already|exists|registered/i.test(r.body.error ?? '')) {
      return 'HTTP 400 (account already exists — continuing to login)';
    }
    throw new Error(`Unexpected HTTP ${r.status}: ${r.body.error ?? JSON.stringify(r.body)}`);
  });
}

// 4. Invalid login check
await step('POST /api/auth/login (wrong password -> 401)', async () => {
  const r = await req(`${API}/api/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: 'wrong-password-999' }),
  });
  assert.equal(r.status, 401);
  return `HTTP ${r.status}`;
});

// 5. Login
let token = null;
let refreshToken = null;
await step(`POST /api/auth/login (${EMAIL})`, async () => {
  const r = await req(`${API}/api/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (r.status !== 200) {
    throw new Error(`HTTP ${r.status}: ${r.body.error ?? JSON.stringify(r.body)}`);
  }
  assert.ok(r.body.accessToken, 'Missing accessToken');
  assert.ok(r.body.refreshToken, 'Missing refreshToken');
  assert.equal(r.body.user?.email, EMAIL);
  token = r.body.accessToken;
  refreshToken = r.body.refreshToken;
  return `HTTP 200 (authenticated as ${r.body.user.email})`;
});

if (!token) {
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\nSummary: ${results.length - failed}/${results.length} passed, ${failed} failed (stopped before authed CRUD).`);
  process.exit(1);
}

const authHeader = () => ({ Authorization: `Bearer ${token}` });

// 6. Refresh token
await step('POST /api/auth/refresh', async () => {
  const r = await req(`${API}/api/auth/refresh`, {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
  assert.equal(r.status, 200);
  assert.ok(r.body.accessToken, 'Missing refreshed accessToken');
  token = r.body.accessToken;
  refreshToken = r.body.refreshToken;
  return 'HTTP 200 (session refreshed)';
});

// 7. GET /api/auth/me
await step('GET /api/auth/me (authed)', async () => {
  const r = await req(`${API}/api/auth/me`, { headers: authHeader() });
  assert.equal(r.status, 200);
  assert.equal(r.body.user?.email, EMAIL);
  return `HTTP 200 (${r.body.user.email})`;
});

// 8. GET /api/workspace
await step('GET /api/workspace (authed)', async () => {
  const r = await req(`${API}/api/workspace`, { headers: authHeader() });
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.body.properties));
  assert.ok(Array.isArray(r.body.shortlistIds));
  return `HTTP 200 (${r.body.properties.length} properties, ${r.body.shortlistIds.length} shortlisted)`;
});

// 9. Shortlist PUT -> GET verify -> DELETE -> GET verify
await step('PUT /api/shortlist/P001 + verify persisted', async () => {
  const putRes = await req(`${API}/api/shortlist/P001`, {
    method: 'PUT',
    headers: authHeader(),
  });
  assert.equal(putRes.status, 200);
  const ws = await req(`${API}/api/workspace`, { headers: authHeader() });
  assert.ok(ws.body.shortlistIds.includes('P001'), 'P001 missing from shortlistIds');
  return 'HTTP 200 (persisted)';
});

await step('DELETE /api/shortlist/P001 + verify removed', async () => {
  const delRes = await req(`${API}/api/shortlist/P001`, {
    method: 'DELETE',
    headers: authHeader(),
  });
  assert.equal(delRes.status, 200);
  const ws = await req(`${API}/api/workspace`, { headers: authHeader() });
  assert.ok(!ws.body.shortlistIds.includes('P001'), 'P001 still in shortlistIds');
  return 'HTTP 200 (removed)';
});

// 10. Assumptions PUT -> GET verify -> DELETE -> GET verify
await step('PUT /api/assumptions + verify persisted', async () => {
  const putRes = await req(`${API}/api/assumptions`, {
    method: 'PUT',
    headers: authHeader(),
    body: JSON.stringify({
      settings: {
        repair_contingency_pct: 30,
        horizon_years: 7,
        use_financing: true,
      },
    }),
  });
  assert.equal(putRes.status, 200);
  const ws = await req(`${API}/api/workspace`, { headers: authHeader() });
  assert.equal(ws.body.assumptions.repair_contingency_pct, 30);
  assert.equal(ws.body.assumptions.horizon_years, 7);
  assert.equal(ws.body.assumptions.use_financing, true);
  return 'HTTP 200 (persisted)';
});

await step('DELETE /api/assumptions + verify defaults restored', async () => {
  const delRes = await req(`${API}/api/assumptions`, {
    method: 'DELETE',
    headers: authHeader(),
  });
  assert.equal(delRes.status, 200);
  const ws = await req(`${API}/api/workspace`, { headers: authHeader() });
  assert.equal(ws.body.assumptions.repair_contingency_pct, 20);
  assert.equal(ws.body.assumptions.horizon_years, 5);
  assert.equal(ws.body.assumptions.use_financing, false);
  return 'HTTP 200 (reset to defaults)';
});

// 11. Overrides PUT -> GET verify -> DELETE -> GET verify
await step('PUT /api/overrides/D001 + verify persisted', async () => {
  const putRes = await req(`${API}/api/overrides/D001`, {
    method: 'PUT',
    headers: authHeader(),
    body: JSON.stringify({
      overrides: {
        address: '550 Oak St',
        zip: '75214',
        repair_estimate: 28000,
      },
    }),
  });
  assert.equal(putRes.status, 200);
  const ws = await req(`${API}/api/workspace`, { headers: authHeader() });
  assert.equal(ws.body.overrides.D001?.address, '550 Oak St');
  assert.equal(ws.body.overrides.D001?.zip, '75214');
  assert.equal(ws.body.overrides.D001?.repair_estimate, 28000);
  return 'HTTP 200 (persisted)';
});

await step('DELETE /api/overrides/D001 + verify removed', async () => {
  const delRes = await req(`${API}/api/overrides/D001`, {
    method: 'DELETE',
    headers: authHeader(),
  });
  assert.equal(delRes.status, 200);
  const ws = await req(`${API}/api/workspace`, { headers: authHeader() });
  assert.equal(ws.body.overrides.D001, undefined);
  return 'HTTP 200 (removed)';
});

// 12. End-to-end proxy check
if (WEB) {
  await step(`GET /api/workspace via proxy (${WEB})`, async () => {
    const r = await req(`${WEB}/api/workspace`, { headers: authHeader() });
    assert.equal(r.status, 200);
    return `HTTP 200 (${r.body.properties.length} properties proxied)`;
  });
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\nSummary: ${results.length - failed}/${results.length} passed, ${failed} failed.`);
process.exit(failed > 0 ? 1 : 0);
