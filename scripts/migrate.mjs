/**
 * Migration runner — use instead of `prisma migrate deploy` which times out on Supabase pooler.
 * Usage: node --env-file=.env.local scripts/migrate.mjs
 *
 * Why: prisma migrate deploy acquires an advisory lock at the session level.
 * PgBouncer transaction mode releases DB connections after each transaction,
 * which drops session-level locks — so the CLI hangs waiting for a lock it already lost.
 * This script uses the pg client directly (same as the app) and applies each
 * pending migration SQL file manually, tracking state in _prisma_migrations.
 */

import pg from 'pg'
import fs from 'fs'
import path from 'path'
import { createHash } from 'crypto'

const { Client } = pg
const client = new Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
console.log('Connected to database.')

// Find all migration directories
const migrationsDir = path.join(process.cwd(), 'prisma', 'migrations')
const migrationDirs = fs.readdirSync(migrationsDir)
  .filter((f) => fs.statSync(path.join(migrationsDir, f)).isDirectory())
  .sort()

let applied = 0
let skipped = 0

for (const dir of migrationDirs) {
  const sqlFile = path.join(migrationsDir, dir, 'migration.sql')
  if (!fs.existsSync(sqlFile)) continue

  // Check if already applied
  const { rows } = await client.query(
    `SELECT id FROM "_prisma_migrations" WHERE migration_name = $1`,
    [dir]
  )
  if (rows.length > 0) {
    console.log(`  ✓ ${dir} (already applied)`)
    skipped++
    continue
  }

  const sql = fs.readFileSync(sqlFile, 'utf8')
  const checksum = createHash('sha256').update(sql).digest('hex').slice(0, 32)

  console.log(`  → Applying: ${dir}`)
  try {
    await client.query(sql)
    await client.query(
      `INSERT INTO "_prisma_migrations" (id, checksum, started_at, finished_at, migration_name, logs, rolled_back_at, applied_steps_count)
       VALUES (gen_random_uuid()::text, $1, NOW(), NOW(), $2, NULL, NULL, 1)`,
      [checksum, dir]
    )
    console.log(`  ✓ ${dir} applied`)
    applied++
  } catch (e) {
    console.error(`  ✗ ${dir} FAILED:`, e.message)
    await client.end()
    process.exit(1)
  }
}

await client.end()
console.log(`\nDone. Applied: ${applied}, already up-to-date: ${skipped}.`)
