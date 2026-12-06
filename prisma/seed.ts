import { PrismaClient, Role } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcryptjs'

function requiredEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

async function main() {
  const adapter = new PrismaPg({ connectionString: requiredEnv('DATABASE_URL') })
  const prisma = new PrismaClient({ adapter })

  try {
    const adminEmail = requiredEnv('ADMIN_EMAIL')
    const adminPassword = requiredEnv('ADMIN_PASSWORD')
    const sellerEmail = requiredEnv('SELLER_EMAIL')
    const sellerPassword = requiredEnv('SELLER_PASSWORD')

    await prisma.user.upsert({
      where: { email: adminEmail },
      update: {},
      create: {
        email: adminEmail,
        password: await bcrypt.hash(adminPassword, 10),
        role: Role.ADMIN,
      },
    })

    await prisma.user.upsert({
      where: { email: sellerEmail },
      update: {},
      create: {
        email: sellerEmail,
        password: await bcrypt.hash(sellerPassword, 10),
        role: Role.SELLER,
      },
    })

    console.log('Seeded admin and seller accounts')
  } finally {
    await prisma.$disconnect()
  }
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error)
    process.exitCode = 1
  })
