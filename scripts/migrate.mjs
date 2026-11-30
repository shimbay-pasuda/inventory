import { config } from 'dotenv'
config({ path: '.env' })

import { readFileSync } from 'fs'
import { createHash } from 'crypto'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

const MIGRATION_NAME = '20241201000000_init'
const migrationSql = readFileSync(
  `prisma/migrations/${MIGRATION_NAME}/migration.sql`,
  'utf8'
)
const checksum = createHash('sha256').update(migrationSql).digest('hex')

async function run() {
  // Create Prisma migrations tracking table if not exists
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
      "id"                    VARCHAR(36) PRIMARY KEY NOT NULL,
      "checksum"              VARCHAR(64) NOT NULL,
      "finished_at"           TIMESTAMPTZ,
      "migration_name"        VARCHAR(255) NOT NULL,
      "logs"                  TEXT,
      "rolled_back_at"        TIMESTAMPTZ,
      "started_at"            TIMESTAMPTZ NOT NULL DEFAULT now(),
      "applied_steps_count"   INTEGER NOT NULL DEFAULT 0
    )
  `)

  // Check if migration already applied
  const existing = await prisma.$queryRawUnsafe(
    `SELECT id FROM "_prisma_migrations" WHERE migration_name = $1`,
    MIGRATION_NAME
  )

  if (existing.length > 0) {
    console.log('⚡ Migration already applied — skipping')
    return
  }

  // Apply the migration SQL
  const statements = migrationSql
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.startsWith('--'))

  for (const sql of statements) {
    await prisma.$executeRawUnsafe(sql)
  }

  // Record migration as applied
  await prisma.$executeRawUnsafe(
    `INSERT INTO "_prisma_migrations" (id, checksum, migration_name, finished_at, applied_steps_count)
     VALUES ($1, $2, $3, now(), $4)`,
    crypto.randomUUID(),
    checksum,
    MIGRATION_NAME,
    1
  )

  console.log(`✅ Migration "${MIGRATION_NAME}" applied successfully`)
}

run()
  .catch((e) => console.error('❌ Migration failed:', e.message))
  .finally(() => prisma.$disconnect())
