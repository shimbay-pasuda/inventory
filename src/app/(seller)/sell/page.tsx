
import { connection } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { SellDashboard } from '@/components/sell/SellDashboard'

export default async function SellPage() {
  await connection()

  const session = await auth()
  if (!session) redirect('/login')

  const products = await prisma.product.findMany({
    include: { stockBatches: { select: { remainingQuantity: true } } },
    orderBy: { name: 'asc' },
  })

  const serialized = products
    .map((p) => ({
      id: p.id,
      name: p.name,
      sellingPrice: p.sellingPrice,
      stock: p.stockBatches.reduce((s, b) => s + b.remainingQuantity, 0),
    }))
    .filter((p) => p.stock > 0)

  return <SellDashboard products={serialized} />
}
