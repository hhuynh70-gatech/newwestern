# AI Log

## Tools I used

- **Antigravity CLI (Gemini Helium High):** Structured `/grill-me` design interview, domain math sanity checks against `data/properties.json`, monorepo scaffolding (`shared/`, `api/`, `web/`, `supabase/`), Dockerfile & GitHub Actions workflow, Vitest test suite, and documentation logs.

## Three prompts that mattered

1. **Initial `/grill-me` requirements & decision-logging prompt:** Set up a relentless design-tree interview covering Maya's 10-minute workflow, dual strategies (Fix & Flip vs. Buy & Hold), transparent ranking, `+20%` repair buffer, sensitivity sliders, and continuous logging to `AI_CONVERSATION_LOG.md` and `DECISION_LOG.md`.
2. **Data Trust / Sanity Checks `/grill-me` prompt:** Added a dedicated trust layer for missing/wrong addresses, invalid ZIPs, missing costs, and outlier plausibility checks—leading to the deterministic 4-category sanity-check engine, `"—"` missing-data display, in-app fix/override flow, and `Simulate Dirty Data (3)` toggle (`D001`–`D003`).
3. **Hosting & CI/CD pivot `/grill-me` prompt:** Switched from a Vercel/Next.js monolith to the user's real infrastructure: Netlify (`web/`), Oracle Cloud `129.80.205.81:8080` (`api/` in Docker), Supabase PostgREST + Auth (no ORM), manual `workflow_dispatch` multi-arch GHCR workflow, and `netlify.toml` reverse-proxying `/api/*`.

## Where the AI was wrong (and what we caught before shipping)

1. **Percentage-ratio vs. dollar-exact Rent vs. Flip rule:** Initially the interview proposed `annual_rent_yield >= 20% * one_time_flip_ROI` to represent a 5-year payback. Running a quick Python audit across all 25 active listings in `data/properties.json` caught TWO real bugs:
   - Because Flip includes 8% selling + 1.5% holding costs (`flip_cost > rent_cost`), `P023` (Atlanta) passed the 20% *percentage ratio* (`9.8% / 43.5% = 22.5%`) even though its actual **dollar break-even was 5.1 years** (not inside 5 years).
   - Every single active listing (25/25), including negative-equity deals (`P010`, `P014`), defaulted to "Rent Best-Fit."
   - **Fix:** Switched to exact dollar profit over the horizon (`horizon_years × annual_rent_profit ≥ net_flip_profit`), replaced the forced single "either/or" badge with **dual independent `Flip` + `Rent` badges**, and pinned negative gross-spread deals to the bottom.
2. **Direct browser fetch to `http://129.80.205.81:8080`:** Naive CORS headers alone fail in production because Netlify serves HTTPS and browsers block `http://` calls as **Mixed Content**. Caught before coding and solved by adding a server-side `/api/*` reverse-proxy redirect in `netlify.toml`.

## How I verified the work

- Audited all 30 rows of `intern-build-challenge-main/data/properties.json` using Python to check ZIP prefixes, null counts, negative gross spreads (`P010`, `P014`), and physical/financial outliers (`P029` `$3.52/sqft` rent, `P019` `$324/sqft` list, `5bd/1ba`).
- Wrote Vitest unit tests (`shared/tests/`) verifying hand-calculated `P001` All-Cash Flip & Rent numbers (Base and `+20%` stressed), fixed-rate mortgage annual debt service, financed Cash-on-Cash math, `P023`-style `> 5 yr` break-even, dual badge thresholds, missing-value `null` handling, all 4 sanity-check rule categories (`D001`–`D003` + outliers + override clearing), and ranking/filtering on the real 30-row dataset.
- Verified TypeScript builds for `shared/`, `api/`, and `web/` (0 errors; Vite production bundle built in 649ms), all **18/18 Vitest unit tests** passed in 8ms, and smoke-tested `api/dist/server.js` live (`GET /api/health` → `200`, unauthenticated `GET /api/workspace` → `401`).

## What I did without AI

- Chose the core product rules: comparing yield with a `+20%` repair buffer, switching from a single either/or badge to dual color-coded `Flip` + `Rent` badges, requiring a non-prefilled demo login, picking the Netlify + OCI + Supabase architecture without an ORM, and choosing manual `workflow_dispatch` builds to avoid wasted multi-arch CI runs.
- Provisioned and holds all real secrets (Supabase credentials, OCI firewall/VM, Netlify site connection) outside the repository and AI context.

## Full history

- Verbatim transcript and round-by-round `/grill-me` history: [`AI_CONVERSATION_LOG.md`](AI_CONVERSATION_LOG.md)
