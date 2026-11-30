import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { DEAD_STOCK_DAYS } from '@/config/constants'

const reportsQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
})

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const query = reportsQuerySchema.safeParse({
    from: req.nextUrl.searchParams.get('from') ?? undefined,
    to: req.nextUrl.searchParams.get('to') ?? undefined,
  })
  if (!query.success) {
    return NextResponse.json({ error: query.error.flatten() }, { status: 400 })
  }

  const now = new Date()
  const dateFilter = {
    gte: query.data.from ? new Date(query.data.from) : startOfDay(now),
    lte: query.data.to ? new Date(query.data.to) : endOfDay(now),
  }

  const deadStockCutoff = new Date()
  deadStockCutoff.setDate(deadStockCutoff.getDate() - DEAD_STOCK_DAYS)

  const [sales, products, lastSalePerProduct] = await Promise.all([
    prisma.sale.findMany({
      where: { createdAt: dateFilter },
      include: { items: true },
    }),
    prisma.product.findMany({
      include: { stockBatches: { select: { remainingQuantity: true } } },
      orderBy: { name: 'asc' },
    }),
    // Most recent sale date per product for dead stock detection
    prisma.saleItem.groupBy({
      by: ['productId'],
      _max: { id: true },
    }),
  ])

  // Build last-sale-date map
  const lastSaleIds = lastSalePerProduct.map((r) => r._max.id).filter(Boolean) as string[]
  const lastSaleItems = lastSaleIds.length
    ? await prisma.saleItem.findMany({
        where: { id: { in: lastSaleIds } },
        select: { productId: true, sale: { select: { createdAt: true } } },
      })
    : []
  const lastSaleByProduct = new Map(lastSaleItems.map((i) => [i.productId, i.sale.createdAt]))

  // Turnover, profit, payment split, daily margin
  let turnover = 0
  let profit = 0
  let cashTotal = 0
  let transferTotal = 0
  const dailyMarginMap: Record<string, { revenue: number; cost: number }> = {}

  for (const sale of sales) {
    const saleCost = sale.items.reduce(
      (sum, item) => sum + item.purchasePriceAtSale * item.quantity,
      0
    )
    turnover += sale.totalAmount
    profit += sale.totalAmount - saleCost

    if (sale.paymentMethod === 'CASH') cashTotal += sale.totalAmount
    else transferTotal += sale.totalAmount

    const day = sale.createdAt.toISOString().slice(0, 10)
    if (!dailyMarginMap[day]) dailyMarginMap[day] = { revenue: 0, cost: 0 }
    dailyMarginMap[day].revenue += sale.totalAmount
    dailyMarginMap[day].cost += saleCost
  }

  // Stock levels + dead stock
  const stockLevels = products.map((p) => ({
    id: p.id,
    name: p.name,
    sellingPrice: p.sellingPrice,
    stock: p.stockBatches.reduce((sum, b) => sum + b.remainingQuantity, 0),
  }))

  const deadStock = stockLevels.filter((p) => {
    if (p.stock === 0) return false
    const lastSale = lastSaleByProduct.get(p.id)
    return !lastSale || lastSale < deadStockCutoff
  })

  const dailyMargin = Object.entries(dailyMarginMap)
    .map(([date, { revenue, cost }]) => ({ date, revenue, cost, margin: revenue - cost }))
    .sort((a, b) => a.date.localeCompare(b.date))

  return NextResponse.json({
    summary: { turnover, profit, cashTotal, transferTotal, salesCount: sales.length },
    dailyMargin,
    deadStock,
    stockLevels,
  })
}

function startOfDay(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

function endOfDay(date: Date): Date {
  const d = new Date(date)
  d.setHours(23, 59, 59, 999)
  return d
}
