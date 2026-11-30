import { PrismaClient, Role } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@shimbay.com'
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123'
  const sellerEmail = process.env.SELLER_EMAIL || 'seller@shimbay.com'
  const sellerPassword = process.env.SELLER_PASSWORD || 'seller123'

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

  console.log('✅ Seeded: admin + seller accounts')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
