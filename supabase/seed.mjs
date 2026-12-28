import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

// Load .env from repo root or backend/.env if present (without extra dependencies)
for (const envPath of [path.join(repoRoot, '.env'), path.join(repoRoot, 'backend', '.env')]) {
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      const val = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  console.error('Copy .env.example to backend/.env (or export env vars) and re-run: npm run seed');
  process.exit(1);
}

const dataPath = path.join(repoRoot, 'intern-build-challenge-main', 'data', 'properties.json');
const raw = fs.readFileSync(dataPath, 'utf8');
const properties = JSON.parse(raw);

const endpoint = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/properties?on_conflict=id`;

const res = await fetch(endpoint, {
  method: 'POST',
  headers: {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=representation',
  },
  body: JSON.stringify(properties),
});

if (!res.ok) {
  const errText = await res.text();
  console.error(`Seed failed (${res.status}): ${errText}`);
  process.exit(1);
}

const inserted = await res.json();
console.log(`Seeded ${inserted.length} properties into Supabase (${supabaseUrl}).`);
