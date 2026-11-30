import { config } from 'dotenv'
config({ path: '.env' })

import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

async function run() {
  const accounts = [
    {
      email: process.env.ADMIN_EMAIL || 'admin@shimbay.com',
      password: process.env.ADMIN_PASSWORD || 'admin123',
      role: 'ADMIN',
    },
    {
      email: process.env.SELLER_EMAIL || 'seller@shimbay.com',
      password: process.env.SELLER_PASSWORD || 'seller123',
      role: 'SELLER',
    },
  ]

  for (const account of accounts) {
    const hashed = await bcrypt.hash(account.password, 10)
    await prisma.user.upsert({
      where: { email: account.email },
      update: {},
      create: { email: account.email, password: hashed, role: account.role },
    })
    console.log(`✅ ${account.role}: ${account.email}`)
  }
}

run()
  .catch((e) => console.error('❌ Seed failed:', e.message))
  .finally(() => prisma.$disconnect())
