export const dynamic = 'force-dynamic'

import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import { SalesTable } from '@/components/admin/SalesTable'

export default async function SalesPage() {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') redirect('/login')

  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)

  const sales = await prisma.sale.findMany({
    where: { createdAt: { gte: startOfToday } },
    include: {
      seller: { select: { email: true } },
      items: {
        include: { product: { select: { name: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  const serialized = sales.map((s) => ({
    id: s.id,
    createdAt: s.createdAt.toISOString(),
    paymentMethod: s.paymentMethod as 'CASH' | 'TRANSFER',
    totalAmount: s.totalAmount,
    sellerEmail: s.seller.email,
    items: s.items.map((i) => ({
      id: i.id,
      productName: i.product.name,
      quantity: i.quantity,
      sellingPriceAtSale: i.sellingPriceAtSale,
    })),
  }))

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Продажи</h1>
        <p className="text-sm text-gray-500 mt-0.5">История продаж</p>
      </div>
      <SalesTable initial={serialized} />
    </div>
  )
}
