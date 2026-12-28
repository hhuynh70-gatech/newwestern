# Decision Log

> Live working log captured during the `/grill-me` design interview. Will be tightened/updated with any build or deploy findings (`What broke`) for final submission matching `intern-build-challenge-main/templates/DECISION_LOG.md`.

## The user and the problem, in my own words

Maya is a real estate investor who buys properties both to fix-and-flip and to buy-and-hold as rentals. Every week ~40 listings arrive and she has 10 minutes between meetings to pick the 3 worth a closer look. Today spreadsheets bury the math and hide bad assumptions; success means she opens the app, trusts the transparent numbers, catches bad/incomplete listings fast, and shortlists her top 3 even on her phone.

## Five decisions I made

1. **Product — Dual Strategy Badges + 5-Year Dollar-Exact Sort:** Every listing shows **two independent color-coded badges** (`Flip` and `Rent`) instead of forcing a single "either/or" label, while the default `All` sort uses exact dollar profit over Maya's horizon (`horizon_yrs × annual_NOI ≥ net_flip_profit`) and shows break-even years. *Options:* single Best-Fit winner badge, weighted 0–100 score. *Why:* some properties are strong flips AND strong rentals, while others lose on flip but cash-flow on rent — dual badges + transparent break-even math remove black-box distrust.
2. **Domain/Math — Conservative +20% Repair Contingency Baked Into Ranking:** Default ranking applies a `+20%` repair buffer while displaying Base and Stressed numbers side by side, and keeps negative gross-spread deals (`P010`, `P014`) visible at the bottom with a red warning badge. *Options:* rank on Base estimates only, hide negative-spread deals automatically. *Why:* rehab estimates are frequently understated, so stress-testing by default keeps fragile deals out of Maya's top 3.
3. **Trust — Local Sanity-Check Engine + Simulated Dirty Data Toggle:** Every listing passes deterministic local checks (identity/location, financial completeness, plausibility/outliers, source/freshness) with yellow **`Needs Check`** badges, `"—"` instead of fake `$0` math, in-app editing to clear flags, and a 1-click **`Simulate Dirty Data (3)`** toggle (`D001`–`D003`). *Options:* external geocoding API, permanently dirty seed rows, read-only flags. *Why:* proves Maya can trust the numbers even when data arrives broken, without polluting the 30-row brief dataset or adding paid API dependencies.
4. **Technical — Simple Two-Folder Layout (`frontend/` + `backend/`) Without an ORM:** Collapsed an initial 3-folder monorepo (`web/` + `api/` + `shared/`) into `frontend/` (Vite + React + Tailwind + `src/domain/` math/sanity engine + Vitest tests) and `backend/` (standalone Express 5 TypeScript API + `@supabase/supabase-js` + plain `supabase/schema.sql`). *Options:* 3-folder npm workspace monorepo, Next.js monolith on Vercel, FastAPI + TS split, Prisma/Drizzle ORM. *Why:* `backend/` only needed types & `DEFAULT_ASSUMPTIONS`, so collapsing removed npm workspace stubbing in the `Dockerfile` and kept the project effortless to read and deploy.
5. **Hosting & CI/CD — Netlify + OCI (`129.80.205.81:8080`) + Manual GHCR Workflow:** Frontend on Netlify with `netlify.toml` reverse-proxying `/api/*` → `http://129.80.205.81:8080/api/:splat` (`status = 200`, `force = true`) to solve both CORS and HTTPS Mixed Content; backend built as a multi-arch (`amd64`/`arm64`) Docker image on manual `workflow_dispatch` and pushed to `ghcr.io/hhuynh70-gatech/newwestern-api` for plain `docker run` on OCI. *Options:* Vercel monolith, auto-build on every push, OCIR + SSH deploy, `docker-compose.yml`. *Why:* matches existing Netlify + OCI + Supabase infrastructure with zero wasted rebuilds on doc/frontend edits and $0/month hosting.

## Detailed Decision Trail (from `/grill-me` interview)

| # | Area | Decision | Options Considered | Why |
| --- | --- | --- | --- | --- |
| 1 | Strategy Mode | Support both Fix & Flip and Buy & Hold via a top-level strategy toggle, with dual badges per listing | Flip-only, Rent-only, simultaneous cards, single Best-Fit badge | Matches Maya's actual workflow while keeping the inbox scannable. |
| 2 | Ranking & Layout | Rank by yield (`profit / total_cost`) in compact rows showing estimated cost, profit, flip vs. rent yield, +20% repair stress factor, and inline formula/flags | Weighted 0–100 score, filter-first triage, direct return ranking | A single black-box score isn't trustworthy; direct yield ratio + explicit cost/profit + break-even years lets Maya verify every ranking in seconds. |
| 3 | Dataset | Use the 30 provided seed listings from `data/properties.json` as-is | Seed as-is, seed + add/CSV import, extend to 40 synthetic listings | Keeps evaluation faithful to the brief's data; saves build time for underwriting clarity & sensitivity analysis. |
| 4 | Above-the-floor Scope | Build interactive sensitivity / stress-test sliders (repairs +20%, ARV -10%, rent shock, horizon, financing) | Side-by-side compare, triage notes, AI deal summaries, saved searches | Directly addresses Maya's trust question and treats estimates as editable assumptions. |
| 5 | Stack (Updated #24) | Initially Next.js + Vercel; **pivoted in Round 5** to Vite React TS (`web/`) on Netlify + TS API (`api/`) in Docker on OCI + Supabase + `shared/` engine | Next.js + Vercel, Next.js + FastAPI | Reuses user's existing Netlify + OCI (`129.80.205.81`) + Supabase setup while keeping one shared TypeScript math engine. |
| 6 | Rent vs. Flip Rule | Dollar-exact horizon comparison (`horizon_yrs × annual_NOI ≥ net_flip_profit`, default 5 yrs) + show exact break-even years (`X.X yrs`) with editable horizon slider | Pure 1-year comparison, % ratio ignoring cost basis, annualized flip cycle only | Testing against `properties.json` showed `% ratio` misclassified `P023` (5.1 yr dollar break-even vs. 22.5% ratio); dollar-exact comparison matches actual profit over time. |
| 7 | Financing Baseline | Default to All-Cash (unlevered ROI & Cap Rate) with optional "Use Financing" toggle for Cash-on-Cash | Financed default, All-Cash only | Keeps baseline math transparent and verifiable while letting Maya test leveraged returns when needed. |
| 8 | Cost Defaults | Editable global flat defaults — Flip: 2% buy close, 8% sell/agent, 1.5% hold (6 mo); Rent: 2% buy close, 35% opex | State-aware tax rates, minimal price+repair only | Transparent, industry-standard rules of thumb across all 5 states without pretending to be live tax-assessor data. |
| 9 | Repair Contingency | Rank using conservative +20% repair contingency by default; show both Base and +20% Stressed figures | Rank on Base + toggle, warning badge only | Prevents fragile deals with razor-thin spreads from sitting at the top of Maya's 10-minute review. |
| 10 | Edge-Case Listings | Hide 5 Pending listings by default ("Show Pending" chip); keep `P010`/`P014` at bottom with red "Negative Spread" badge; subtle "Legacy Source" caution tag | Show all with Pending muted, hide negative spread too | Keeps Maya focused on actionable inventory without silently hiding flawed listings she might want to audit. |
| 11 | Dual Strategy Badges | Two independent color-coded badges per listing: **`Flip`** and **`Rent`** (green/amber/red) | Single Best-Fit winner badge | Some deals are great flips AND great rentals, while others lose on flip but cash-flow on rent. |
| 12 | Financing Defaults | Rent: 20% down, 7.0% APR, 30-yr fixed (incl. 2% buy close). Flip: 10% down + 100% rehab financed, 11% APR interest-only for 6 mo, 2 pts origination (all editable) | Rent-only financing, single shared slider | Reflects real-world investor financing (hard money vs. conventional) while remaining optional and editable. |
| 13 | Auth & User Scope | Supabase Auth (email + password) with RLS scoping `shortlists`, `user_assumptions`, and `property_overrides` to `auth.uid()`; empty Sign In fields + optional Create Account tab (no prefill) | Open shared workspace, pre-filled demo login, custom cookie auth | Protects Maya's saved shortlist and custom assumptions per account; satisfies rubric's demo-account rule. |
| 14 | Detail & Mobile UX | Compact ranked rows (mobile cards) + slide-over detail drawer (full screen on mobile) with formula breakdown, Base vs. +20% stress, estimate sliders, and Shortlist action | Inline row accordion, dedicated `/properties/[id]` route | Fast side-by-side browsing without losing scroll/filter position; full-screen sheet keeps mobile usability crisp. |
| 15 | Repo Layout | Monorepo at repo root (`web/`, `api/`, `shared/`, `supabase/`, `.github/workflows/`); leave `intern-build-challenge-main/` untouched as reference | Single Next.js root app, subfolder `/app` | Clean separation for Netlify base/publish config, Docker build context, and shared tests. |
| 16 | Badge Thresholds | Flip: Green ≥15%, Amber 5–14.9%, Red <5%/neg. Rent: Green ≥7%, Amber 5–6.9%, Red <5%. Default sort (`All`): dollar-exact horizon effective yield, negative spread pushed to bottom | Rent green ≥6%, user-editable thresholds | Clear, memorable investor benchmarks with high-contrast visual triage. |
| 17 | Shortlist & Filters | Sticky `Shortlist (X / 3)` pill/tab (soft target, allows >3) + filters: City, Property Type, Show Pending, Max All-In Cost, Green-Only badges, Address Search | Hard cap at 3, minimal filters | Reinforces Maya's 10-minute "pick 3" goal without frustrating her when 4–5 deals deserve follow-up. |
| 18 | Visual Style & Tests | Clean light-mode financial workspace (white/slate, tabular numerals, emerald/amber/rose badges) + Vitest unit tests for core math, sorting, filtering, and sanity checks | Dark mode, light/dark toggle | Crisp daylight readability on desktop and phone and fast deterministic tests. |
| 19 | Sanity Check Demo | Keep the 30 clean seed listings faithful + 1-click **`Simulate Dirty Data (3)`** toggle injecting `D001` (missing address + `"752X"`), `D002` (Dallas/Atlanta ZIP `"30301"` mismatch + `ARV < list`), `D003` (missing repair + rent) | Permanently dirty seed data, clean-only rows, Track 3 CSV preview | Demonstrates missing/corrupt-data protection cleanly without polluting the 30-row dataset from the brief. |
| 20 | Sanity Rule Scope | Deterministic local validation across 4 categories: Identity/Location, Financial Completeness, Plausibility/Outliers, Source/Freshness | External geocoding API, subset only | $0 cost, instant, offline-safe, and 100% unit-testable with Vitest. |
| 21 | Flag Display & Sorting | Yellow **`Needs Check`** badge with exact reason chips; missing required inputs show `"—"` instead of fake `$0` math; critical-missing rows sort below clean rows while soft warnings stay ranked normally | Collapse all warnings into separate section, badge-only no sort change | Never lets bogus `$0` math masquerade as a top deal, while still letting Maya see soft cautions inline. |
| 22 | In-App Fix Flow | Maya can edit flagged fields (`address`, `zip`, `list_price`, `arv_estimate`, `repair_estimate`, `rent_estimate_monthly`) in the detail drawer; fixing clears the flag, saves to Supabase Postgres (`property_overrides`), tags `"User-edited"`, and offers `Reset` | Read-only warnings | Turns warnings into actionable remediation that persists across refresh and redeploy. |
| 23 | Trust Checklist UI | Every listing's detail drawer includes a compact **`Data Trust Checks`** checklist (green checks for passed rules, yellow warnings for flagged rules) + subtle data-quality summary chip on inbox rows | Warnings-only (silent when clean) | Gives Maya confidence in *why* a deal passed inspection, not only when something is broken. |
| 24 | Split Hosting | **Netlify** serves `web/` (Vite + React + Tailwind); **Oracle Cloud (`129.80.205.81:8080`)** runs `api/` (TS Docker container) | Vercel monolith, Next.js + FastAPI | Uses user's existing Netlify + OCI infrastructure while sharing `shared/` TS logic. |
| 25 | CORS & Mixed Content | `netlify.toml` reverse-proxies `/api/*` → `http://129.80.205.81:8080/api/:splat` (`status = 200`, `force = true`) + backend explicit CORS allowlist | Direct HTTP fetch from HTTPS frontend (blocked by browsers), TLS proxy setup on OCI | Fixes both CORS preflight and HTTPS→HTTP Mixed Content blocking with zero extra TLS domain setup. |
| 26 | CI/CD & Image Registry | GitHub Actions **manual `workflow_dispatch` only** builds multi-arch (`linux/amd64,linux/arm64`) image and pushes to **`ghcr.io/hhuynh70-gatech/newwestern-api`** (no SSH secret needed) | Auto-build on every push to `main`, OCIR + SSH auto-deploy | Zero wasted multi-arch rebuilds while editing docs/frontend; matches "build whenever I'm done." |
| 27 | OCI Runtime Packaging | Plain **`Dockerfile`** + documented **`docker run`** command in `README.md` | `docker-compose.yml` + helper scripts | Minimal surface area for a single backend container. |
| 28 | DB Client (No ORM) | **`@supabase/supabase-js`** (PostgREST + Auth enforcing RLS via user JWT) + plain `supabase/schema.sql` & seed script (using `DATABASE_URL` or service role); **no ORM** | Prisma / Drizzle ORM, direct `pg` + custom JWT/bcrypt | Only 4 small tables; skipping an ORM removes migration bloat and keeps the Docker image small and fast. |
| 29 | Folder Simplification | Collapsed `web/` + `api/` + `shared/` into standalone **`frontend/` + `backend/`** (domain logic in `frontend/src/domain/`, tests in `frontend/tests/`, types/defaults inlined in `backend/src/types.ts`) | Keep 3-folder npm workspaces monorepo | After checking imports, `api/` only used types + `DEFAULT_ASSUMPTIONS`; collapsing removed workspace stubs from `Dockerfile` and simplified local & CI builds. |

## Assumptions

- **Synthetic data disclaimer:** All 30 listings in `properties.json` are synthetic; ARV, repair, and rent are *estimates* and visibly labeled as editable.
- **High synthetic rent ratios:** Seed rents hit up to 1.78% of all-in cost (1% rule), so nearly all viable deals break even on Rent inside 5 years under All-Cash assumptions. Exposing the horizon slider and dual badges makes this visible.
- **All-Cash defaults:**
  - Flip: `buy_close = 2% × list_price`, `hold_cost = 1.5% × list_price` (6 mo baseline), `sell_cost = 8% × ARV`, `total_cost = list_price + eff_repair + buy_close + hold_cost + sell_cost`, `net_profit = ARV - total_cost`, `ROI = net_profit / total_cost`.
  - Rent: `buy_close = 2% × list_price`, `total_cost = list_price + eff_repair + buy_close`, `annual_NOI = rent_monthly × 12 × (1 - 0.35)`, `Cap Rate = annual_NOI / total_cost`.
  - **Negative gross spread:** `ARV - (list_price + repair_estimate) <= 0` — flagged red (`P010` = -$22k, `P014` = -$24k).
- **Financing toggle assumptions (optional):**
  - Rent: 20% down on `list_price` (80% LTV loan at 7.0% APR, 30-yr fixed), cash invested = `down_payment + eff_repair + buy_close`, `annual_cash_flow = annual_NOI - annual_debt_service`, `CoC = annual_cash_flow / cash_invested`.
  - Flip: 10% down on `list_price` + 100% of `eff_repair` financed (loan = `0.90 × list_price + eff_repair`), 11.0% APR interest-only for `hold_months`, 2 pts origination on loan amount, cash invested = `0.10 × list_price + buy_close + orig_fee + interest_cost + hold_cost`.
- **Flat opex across states:** Uses an editable 35% operating expense ratio rather than live county tax feeds (TX, GA, TN, IN, MO differ meaningfully).
- **OCI firewall/security list:** Port `8080/tcp` must be opened in OCI VCN Ingress Rules and VM firewall (`ufw`/`firewalld`) so Netlify's proxy can reach `http://129.80.205.81:8080`.
- **If an assumption is wrong:** Every cost %, contingency %, shock %, horizon, and financing input is editable globally or per property, and all sanity-check fields can be corrected in-app.

## What I cut

- **ORM (Prisma/Drizzle)** (unnecessary for 4 simple tables; `@supabase/supabase-js` + plain SQL schema is lighter).
- **Automatic multi-arch CI builds on every push** (manual `workflow_dispatch` avoids wasting minutes on doc/UI commits).
- **Automated SSH deploy & `docker-compose.yml`** (plain `Dockerfile` + `docker run` keeps setup simpler for a single API container).
- **AI-generated deal summaries** (keeps every number deterministic and verifiable).
- **Side-by-side 3-deal comparison matrix** (compact ranked rows + slide-over detail drawer handle fast triage).
- **CSV import / admin listing CRUD** (dataset stays fixed at 30 clean seed listings + 3 toggleable demo dirty records).
- **Saved searches & email alerts** (outside the 4–6h core flow).
- **External geocoding/ZIP API & per-state tax lookup API** (zero external runtime dependency or API cost).
- **Hard 3-deal shortlist cap** (soft `X / 3` target guides without blocking).

## What broke

- **Initial `web/` TypeScript build (`TS2339`):** `import.meta.env.VITE_API_BASE_URL` failed typecheck because `web/src/vite-env.d.ts` was missing. Added `/// <reference types="vite/client" />` and rebuilt cleanly (all 3 workspaces build with 0 errors).
- **Pre-deploy `api/Dockerfile` flag review:** Caught combining `--workspaces` with `--workspace=...` on `npm install` (which behaves inconsistently across npm versions). Simplified to `npm install --workspaces --include-workspace-root=false` using the stub `web/package.json`.
- **Pre-code math & infra checks:** Running Python against `properties.json` caught that `% ratio` misclassified `P023` (5.1-yr dollar break-even) and left 0 Flip winners; switching from Vercel to Netlify + OCI caught HTTPS→HTTP Mixed Content blocking (solved via `netlify.toml` `/api/*` proxy).

## Hosting and cost

- **Frontend:** Netlify (Free tier — $0/mo)
- **Backend:** Oracle Cloud Always Free VM (`129.80.205.81:8080`, Docker — $0/mo)
- **Container Registry:** GitHub Container Registry (`ghcr.io/hhuynh70-gatech/newwestern-api` — $0/mo for public/low-storage usage)
- **Database & Auth:** Supabase Postgres + Auth (Free tier — $0/mo)
- **First bottleneck at 1,000 concurrent users:** Single OCI VM CPU/memory & Supabase free-tier connection/auth rate limits (mitigated later by a managed container tier / load balancer, Caddy HTTPS, and Supabase Pro with Supavisor pooling).

## If I had one more week

1. **Add Caddy HTTPS + domain on OCI** (plus SSH auto-deploy on `api/**` changes) so direct API traffic is encrypted end-to-end without relying on Netlify's proxy.
2. **Side-by-side comparison view for shortlisted deals** — direct delta table for Maya's final 3 picks.
3. **State-aware property tax & insurance defaults** — automatic baselines for TX vs. GA/TN/IN/MO.
