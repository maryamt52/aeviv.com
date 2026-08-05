#!/usr/bin/env node
/**
 * Generates server/db/migrations/0006_seed_free_exercise_db.sql from the
 * bundled Free Exercise DB dataset (scripts/data/free-exercise-db.json).
 *
 * Free Exercise DB (github.com/yuhonas/free-exercise-db) is released under
 * the Unlicense — genuine public domain, no attribution required, no
 * commercial-use restriction. This is a real, legally-clean provider, not
 * placeholder data: exercise_providers.type is 'licensed', not 'sample'.
 *
 * Images are hot-linked to the dataset's own GitHub raw content rather than
 * self-hosted on R2 — a reasonable interim choice (no Cloudflare account
 * access to provision a bucket yet), documented as a fast-follow once one
 * exists. No video in this source (images only), so video_url stays null —
 * consistent with "no fabricated media."
 *
 * Re-run with: node scripts/generate-free-exercise-db-migration.mjs
 * (only needed if the upstream dataset changes; this is a one-time import,
 * not something the running app calls.)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SOURCE = join(__dirname, 'data', 'free-exercise-db.json');
const OUTPUT = join(__dirname, '..', 'server', 'db', 'migrations', '0006_seed_free_exercise_db.sql');
const IMAGE_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';
const PROVIDER_ID = 'provider_free_exercise_db';
const LICENSE_METADATA = 'free_exercise_db_unlicense_public_domain';

const EQUIPMENT_MAP = { 'body only': 'none', 'e-z curl bar': 'ez curl bar' };
const LEVEL_MAP = { expert: 'advanced' }; // our schema's difficulty enum has no "expert"

function sqlString(value) {
  if (value === null || value === undefined) return 'NULL';
  return `'${String(value).replace(/'/g, "''")}'`;
}

function sqlJsonArray(values) {
  return sqlString(JSON.stringify(values ?? []));
}

const raw = JSON.parse(readFileSync(SOURCE, 'utf8'));
const now = new Date().toISOString();

const lines = [];
lines.push('-- Seeds the Free Exercise DB dataset (Unlicense / public domain — see');
lines.push('-- scripts/generate-free-exercise-db-migration.mjs for provenance and');
lines.push('-- regeneration instructions). Idempotent: safe to re-run.');
lines.push('');
lines.push(
  `INSERT INTO exercise_providers (id, name, type, attribution_text, created_at) VALUES (${sqlString(
    PROVIDER_ID,
  )}, ${sqlString('Free Exercise DB')}, ${sqlString('licensed')}, NULL, ${sqlString(
    now,
  )}) ON CONFLICT (id) DO NOTHING;`,
);
lines.push('');

let count = 0;
for (const item of raw) {
  const id = `fedb_${item.id}`;
  const equipmentRaw = item.equipment ? [EQUIPMENT_MAP[item.equipment] ?? item.equipment] : [];
  const difficulty = LEVEL_MAP[item.level] ?? item.level ?? null;
  const instructions = Array.isArray(item.instructions) ? item.instructions.join(' ') : '';
  const imageUrl =
    Array.isArray(item.images) && item.images.length > 0 ? `${IMAGE_BASE}/${item.images[0]}` : null;

  if (!item.name || !instructions || !item.primaryMuscles?.length) continue; // skip incomplete entries rather than insert junk

  lines.push(
    `INSERT INTO exercises (id, provider_id, external_id, name, instructions, equipment, primary_muscles, secondary_muscles, movement_pattern, difficulty, image_url, video_url, license_metadata, sync_status, created_at, updated_at) VALUES (` +
      [
        sqlString(id),
        sqlString(PROVIDER_ID),
        sqlString(item.id),
        sqlString(item.name),
        sqlString(instructions),
        sqlJsonArray(equipmentRaw),
        sqlJsonArray(item.primaryMuscles),
        sqlJsonArray(item.secondaryMuscles),
        sqlString(item.force ?? null),
        sqlString(difficulty),
        sqlString(imageUrl),
        'NULL',
        sqlString(LICENSE_METADATA),
        sqlString('synced'),
        sqlString(now),
        sqlString(now),
      ].join(', ') +
      `) ON CONFLICT (id) DO NOTHING;`,
  );
  count++;
}

writeFileSync(OUTPUT, lines.join('\n') + '\n');
console.log(`Wrote ${count} exercise inserts to ${OUTPUT}`);
