# DealLens

A cost-benefit deal triage app for real estate investors who evaluate both Fix & Flip and Buy & Hold listings and need to shortlist their top 3 in under 10 minutes—even on a phone.

**Live URL:** _Add your Netlify URL here after deploy (e.g. `https://<site>.netlify.app`)_  
**Track:** Track 1 — Investor Marketplace  
**Video walkthrough:** _Add 3–5 min Loom/YouTube link here_

---

## The problem

Maya receives ~40 property listings a week and has 10 minutes between meetings to pick the 3 worth a closer look. Spreadsheets bury the real underwriting math behind inconsistent formulas and hide bad assumptions—making it easy to chase fragile flips or trust broken data.

## What I built

1. **Non-prefilled account login** (Supabase Auth, empty Sign In + optional Create Account tab). Demo credentials are shared separately in the submission message.
2. **Ranked Deal Inbox** (`All` / `Flip` / `Rent` strategy toggle):
   - Compact tabular rows on desktop, stacked cards on mobile.
   - **Dual independent color-coded badges per listing:**
     - **Flip:** Green `≥ 15%` ROI · Amber `5–14.9%` · Red `< 5%` / negative
     - **Rent:** Green `≥ 7%` yield · Amber `5–6.9%` · Red `< 5%`
   - Conservative **`+20%` repair contingency** baked into the default ranking; Base vs. Stressed visible everywhere.
   - Default **`All`** sort compares **exact dollar profit over your horizon** (`horizon_years × annual_rent_profit ≥ net_flip_profit`, default 5 yrs) and displays break-even years per row.
   - **`5` Pending listings** hidden by default (`Show Pending` filter chip). Negative gross-spread deals (`P010`, `P014`) stay visible at the bottom with a red **`Negative Spread`** badge.
3. **Slide-over Detail Drawer** (full screen on mobile):
   - Inline formula breakdown tracing every cost, fee, loan/interest input, and return.
   - Base vs. `+20%` Stressed side-by-side strip.
   - Editable per-property estimate & data-fix form (saves to Supabase `property_overrides`, tags `User-edited`, includes `Reset`).
   - **`Data Trust Checks`** checklist (green checkmarks for passed rules, yellow warnings for failed rules).
4. **Data Trust / Sanity Checks + `Simulate Dirty Data (3)` toggle:**
   - Local deterministic rules across 4 categories: Identity/Location (missing address, malformed street, 5-digit ZIP, ZIP/city/state prefix match), Financial Completeness (missing/zero price, ARV, repair, rent), Plausibility/Outliers (`ARV < list`, price/sqft, rent/sqft, bed/bath ratio), and Source/Freshness (`Legacy System`, stale `> 75` days).
   - Missing required financial inputs display `—` instead of fake `$0` math, and critical-missing rows sort below valid deals.
   - Toggle **`Simulate Dirty Data (3)`** to inject `D001` (missing address + `"752X"`), `D002` (Dallas/Atlanta ZIP `"30301"` mismatch + `ARV < list`), and `D003` (missing repair + rent) and fix them live.
5. **Global Assumptions & Stress-Test Panel:**
   - Edit repair contingency %, ARV/rent shocks, horizon years, buy/sell/hold/opex %, hold months, and toggle optional **Use Financing** (Cash-on-Cash returns).
6. **Sticky `Shortlist (X / 3)` pill** (soft target, allows saving > 3; persists across refresh & redeploy).

## Formulas & default assumptions

| Mode | Metric | Default Formula |
| --- | --- | --- |
| **All-Cash Flip** | `total_cost` | `list_price + (repair × (1 + contingency)) + (list_price × 2%) + (list_price × 1.5% × hold_mo/6) + (effective_ARV × 8%)` |
| **All-Cash Flip** | `net_profit` / `ROI` | `effective_ARV − total_cost` · `net_profit / total_cost` |
| **All-Cash Rent** | `total_cost` | `list_price + (repair × (1 + contingency)) + (list_price × 2%)` |
| **All-Cash Rent** | `annual_NOI` / `Cap Rate` | `(effective_rent × 12) × (1 − 35%)` · `annual_NOI / total_cost` |
| **Financed Flip** | Loan / CoC | `10%` down on `list_price` + `100%` rehab financed, `11%` APR interest-only, `2 pts` origination; `ROI = net_profit / cash_invested` |
| **Financed Rent** | Loan / CoC | `20%` down on `list_price`, `7.0%` APR, `30-yr` fixed; `CoC = (annual_NOI − annual_debt_service) / cash_invested` |
| **Gross Spread** | Equity check | `ARV − (list_price + repair_estimate)` (flagged red if `≤ 0`: `P010 = −$22k`, `P014 = −$24k`) |
| **Break-Even** | Years to match flip | `net_flip_profit / annual_rent_profit` (`0` / `Rent only` if flip profit `≤ 0` and rent profit `> 0`) |

All estimates and percentages are editable in the UI.

## Key decisions

See full log in [DECISION_LOG.md](DECISION_LOG.md). Top three:

1. **Dual independent badges + dollar-exact horizon sort** instead of a single black-box score or either/or winner label.
2. **Local deterministic sanity checks + `Simulate Dirty Data (3)` toggle** so data-trust protection is demonstrable without polluting the 30-row brief dataset.
3. **Simple two-folder layout (`frontend/` + `backend/`) without an ORM** — collapsed an initial 3-folder monorepo (`web/` + `api/` + `shared/`) into two standalone apps with a dead-simple `backend/Dockerfile`, and Netlify reverse-proxy (`/api/*`) eliminating both CORS and HTTPS Mixed Content against OCI `129.80.205.81:8080`.

## Architecture & hosting ($0/month)

```text
Browser (HTTPS)
   │
   ▼
Netlify (frontend/ — Vite + React + Tailwind)
   │  netlify.toml proxies /api/* -> http://129.80.205.81:8080/api/:splat (fixes CORS + Mixed Content)
   ▼
Oracle Cloud VM 129.80.205.81:8080 (backend/ — Express 5 + @supabase/supabase-js in Docker)
   │  RLS enforced via caller's Bearer JWT
   ▼
Supabase Postgres & Auth (4 tables: properties, shortlists, user_assumptions, property_overrides)
```

- **Frontend:** Netlify Free Tier ($0/mo)
- **Backend:** Oracle Cloud Always Free VM + Docker ($0/mo)
- **Container Registry:** GitHub Container Registry `ghcr.io/hhuynh70-gatech/newwestern-api` ($0/mo)
- **Database & Auth:** Supabase Free Tier ($0/mo)

## Project structure

- `frontend/` — Vite + React 19 + Tailwind CSS v4 UI, domain logic (`frontend/src/domain/`: underwriting, sanity checks, ranking/filtering), and Vitest suite (`frontend/tests/`).
- `backend/` — Standalone Express 5 TypeScript API + lean `Dockerfile` + `.dockerignore` (no ORM; uses `@supabase/supabase-js`).
- `supabase/` — `schema.sql` (4 tables + RLS policies) and `seed.mjs` (loads the 30 clean listings from `intern-build-challenge-main/data/properties.json`).
- `.github/workflows/build-api-image.yml` — Manual `workflow_dispatch` multi-arch (`linux/amd64,linux/arm64`) build & push to GHCR.
- `netlify.toml` — Netlify build config, `/api/*` reverse proxy to `129.80.205.81:8080`, SPA fallback, security headers.
- `intern-build-challenge-main/` — Original challenge brief and seed data (kept untouched).

## Running locally

### 1. Database & seed (Supabase)
1. Open your Supabase project's **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
2. Create `backend/.env` from `backend/.env.example` (never commit real secrets). Required env var names:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` _(used only for the one-time seed script)_
   - `PORT` (default `8080`)
   - `CORS_ORIGINS` (comma-separated allowed origins)
3. Install dependencies and seed the 30 properties:
   ```bash
   npm --prefix backend install
   npm --prefix frontend install
   npm run seed
   ```

### 2. Start backend + frontend locally
```bash
# Terminal 1 — Backend API on http://localhost:8080
npm run dev:backend

# Terminal 2 — Frontend on http://localhost:5173 (Vite proxies /api -> localhost:8080)
npm run dev:frontend
```

## Deploying Backend to Oracle Cloud (`129.80.205.81:8080`)

1. Open GitHub → **Actions** → **Build and Push API Image to GHCR** → **Run workflow** (manual `workflow_dispatch` builds `linux/amd64` + `linux/arm64` and pushes to `ghcr.io/hhuynh70-gatech/newwestern-api:latest`).
2. Make sure port **`8080/tcp`** is allowed in your OCI VCN Ingress Rules **and** VM firewall.
3. On your OCI VM, create an env file (e.g. `~/deallens-api.env`) containing `PORT`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `CORS_ORIGINS`, then pull and run:
   ```bash
   docker pull ghcr.io/hhuynh70-gatech/newwestern-api:latest
   docker rm -f deallens-api 2>/dev/null || true
   docker run -d \
     --name deallens-api \
     --restart unless-stopped \
     -p 8080:8080 \
     --env-file ~/deallens-api.env \
     ghcr.io/hhuynh70-gatech/newwestern-api:latest
   ```
   Verify with: `curl http://129.80.205.81:8080/api/health`
4. Push to GitHub and connect the repo in **Netlify** — `netlify.toml` handles build (`npm --prefix frontend install && npm --prefix frontend run build`), publish (`frontend/dist`), and `/api/*` proxying automatically.

## Tests

```bash
npm test
```

Vitest covers:
- Hand-verified All-Cash Flip & Rent math on seed property `P001` (Base and `+20%` stressed)
- Hold-month scaling, ARV/rent shocks, and negative gross-spread detection (`P010 = -$22k`)
- Safe `null` / `—` handling for missing inputs (never fake `$0` math)
- Fixed mortgage annual debt service & leveraged Flip/Rent Cash-on-Cash math
- Dollar-exact horizon comparison (`P023`-style `> 5 yr` break-even) and dual badge thresholds
- All 4 sanity-check rule categories, demo dirty records (`D001`–`D003`), outlier warnings, and flag clearing via in-app overrides
- Pending filtering, shortlist override of Pending, and multi-tier ranking order on the real 30-row dataset

## AI usage

- AI log (one page): [AI_LOG.md](AI_LOG.md)
- Full conversation transcript: [AI_CONVERSATION_LOG.md](AI_CONVERSATION_LOG.md)
- Decision log: [DECISION_LOG.md](DECISION_LOG.md)

## Known limitations

- **Flat operating expense ratio (35%):** Does not model real state-by-state property tax differences across TX, GA, TN, IN, and MO.
- **Synthetic rent ratios:** Seed data rents reach up to 1.78% of all-in cost, so under All-Cash 5-year assumptions most viable listings break even on Rent inside 5 years.
- **HTTP between Netlify proxy and OCI:** Traffic from the browser to Netlify is HTTPS, while Netlify's server-side proxy currently calls `http://129.80.205.81:8080` directly. Adding a domain + Caddy TLS proxy on OCI is the #1 post-challenge hardening step.
- **Live deployment pending user credentials:** Supabase keys, GitHub Actions GHCR package visibility/run, OCI `docker run`, and Netlify site connect are completed by the repo owner using their own credentials (never committed to git).
