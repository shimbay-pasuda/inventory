export const dynamic = 'force-dynamic'

import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import { StatsCard } from '@/components/admin/StatsCard'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { AlertTriangle, PackageX } from 'lucide-react'

function fmt(n: number) {
  return n.toLocaleString('ru-RU') + ' сум'
}

export default async function DashboardPage() {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') redirect('/login')

  const today = new Date()
  const startOfToday = new Date(today.setHours(0, 0, 0, 0))

  const [todaySales, products] = await Promise.all([
    prisma.sale.findMany({
      where: { createdAt: { gte: startOfToday } },
      include: { items: true },
    }),
    prisma.product.findMany({
      include: { stockBatches: { select: { remainingQuantity: true } } },
    }),
  ])

  const turnover = todaySales.reduce((sum, s) => sum + s.totalAmount, 0)

  const profit = todaySales.reduce(
    (sum, sale) =>
      sum +
      sale.items.reduce(
        (s, i) => s + (i.sellingPriceAtSale - i.purchasePriceAtSale) * i.quantity,
        0
      ),
    0
  )

  const cashTotal = todaySales
    .filter((s) => s.paymentMethod === 'CASH')
    .reduce((sum, s) => sum + s.totalAmount, 0)

  const transferTotal = todaySales
    .filter((s) => s.paymentMethod === 'TRANSFER')
    .reduce((sum, s) => sum + s.totalAmount, 0)

  const productsWithStock = products.map((p) => ({
    id: p.id,
    name: p.name,
    stock: p.stockBatches.reduce((sum, b) => sum + b.remainingQuantity, 0),
  }))

  const lowStockProducts = productsWithStock.filter((p) => p.stock > 0 && p.stock <= 5)
  const zeroStockProducts = productsWithStock.filter((p) => p.stock === 0)

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {new Date().toLocaleDateString('ru-RU', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard
          title="Оборот сегодня"
          value={fmt(turnover)}
          subtitle={`${todaySales.length} продаж`}
          trend="neutral"
          accent="blue"
        />
        <StatsCard
          title="Прибыль сегодня"
          value={fmt(profit)}
          subtitle={turnover > 0 ? `${Math.round((profit / turnover) * 100)}% маржа` : undefined}
          trend={profit > 0 ? 'up' : profit < 0 ? 'down' : 'neutral'}
          accent="green"
        />
        <StatsCard
          title="Наличные"
          value={fmt(cashTotal)}
          accent="orange"
        />
        <StatsCard
          title="Перевод"
          value={fmt(transferTotal)}
          accent="purple"
        />
      </div>

      <Separator />

      {lowStockProducts.length > 0 && (
        <div className="bg-white rounded-xl ring-1 ring-foreground/10 p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="size-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-gray-900">
              Заканчивается ({lowStockProducts.length})
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {lowStockProducts.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 rounded-lg border border-amber-200"
              >
                <span className="text-sm text-gray-800">{p.name}</span>
                <Badge variant="secondary" className="text-xs bg-amber-100 text-amber-700 border-0">
                  {p.stock} шт.
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {zeroStockProducts.length > 0 && (
        <div className="bg-white rounded-xl ring-1 ring-foreground/10 p-5">
          <div className="flex items-center gap-2 mb-4">
            <PackageX className="size-4 text-red-500" />
            <h2 className="text-sm font-semibold text-gray-900">
              Нет в наличии ({zeroStockProducts.length})
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {zeroStockProducts.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-2 px-3 py-1.5 bg-red-50 rounded-lg border border-red-200"
              >
                <span className="text-sm text-gray-800">{p.name}</span>
                <Badge variant="secondary" className="text-xs bg-red-100 text-red-600 border-0">
                  0 шт.
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {lowStockProducts.length === 0 && zeroStockProducts.length === 0 && (
        <div className="text-sm text-gray-400 text-center py-4">
          Все товары в наличии
        </div>
      )}
    </div>
  )
}
