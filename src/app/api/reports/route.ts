import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { DEAD_STOCK_DAYS } from '@/config/constants'
import { dateRangeQuerySchema } from '@/schemas/date-range.schema'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const query = dateRangeQuerySchema.safeParse({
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

  const [sales, debtPayments, products, lastSaleByProductRows] = await Promise.all([
    prisma.sale.findMany({
      where: { createdAt: dateFilter },
      include: {
        items: true,
        // Include returns so we can subtract them from turnover/profit
        returns: { include: { items: true } },
      },
    }),
    // Debt payments received in this period (real money in, even from old debts)
    prisma.debtPayment.findMany({
      where: { createdAt: dateFilter },
    }),
    prisma.product.findMany({
      include: { stockBatches: { select: { remainingQuantity: true } } },
      orderBy: { name: 'asc' },
    }),
    prisma.$queryRaw<Array<{ productId: string; lastSaleAt: Date }>>`
      SELECT item."productId", MAX(sale."createdAt") AS "lastSaleAt"
      FROM "SaleItem" AS item
      INNER JOIN "Sale" AS sale ON sale."id" = item."saleId"
      GROUP BY item."productId"
    `,
  ])

  const lastSaleByProduct = new Map(
    lastSaleByProductRows.map((row) => [row.productId, row.lastSaleAt])
  )

  let turnover = 0
  let profit = 0
  let cashTotal = 0
  let transferTotal = 0
  let debtTotal = 0  // new DEBT sales (net of returns) in this period
  const dailyMarginMap: Record<string, { revenue: number; cost: number }> = {}

  for (const sale of sales) {
    const saleCost = sale.items.reduce((sum, item) => sum + item.purchaseCostAtSale, 0)

    // Calculate what was returned from this sale (revenue and cost)
    let returnedRevenue = 0
    let returnedCost = 0
    for (const ret of sale.returns) {
      for (const retItem of ret.items) {
        const saleItem = sale.items.find((i) => i.id === retItem.saleItemId)
        if (!saleItem) continue
        // Per-unit average cost (Q5 acknowledged as acceptable approximation)
        const perUnitCost = saleItem.quantity > 0
          ? saleItem.purchaseCostAtSale / saleItem.quantity
          : 0
        returnedRevenue += retItem.quantity * saleItem.sellingPriceAtSale
        returnedCost += retItem.quantity * perUnitCost
      }
    }

    const netRevenue = sale.totalAmount - returnedRevenue
    const netCost = saleCost - returnedCost

    turnover += netRevenue
    profit += netRevenue - netCost

    // Cash/transfer split — DEBT goes to debtTotal, NOT transferTotal
    if (sale.paymentMethod === 'CASH') cashTotal += netRevenue
    else if (sale.paymentMethod === 'TRANSFER') transferTotal += netRevenue
    else debtTotal += netRevenue  // DEBT

    const day = sale.createdAt.toISOString().slice(0, 10)
    if (!dailyMarginMap[day]) dailyMarginMap[day] = { revenue: 0, cost: 0 }
    dailyMarginMap[day].revenue += netRevenue
    dailyMarginMap[day].cost += netCost
  }

  // Debt payments received in this period count as real cash/transfer income
  for (const payment of debtPayments) {
    if (payment.paymentMethod === 'CASH') cashTotal += payment.amount
    else if (payment.paymentMethod === 'TRANSFER') transferTotal += payment.amount
    // Note: debt payments don't add to turnover (already counted when the sale happened)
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
    summary: {
      turnover,
      profit,
      cashTotal,
      transferTotal,
      debtTotal,
      salesCount: sales.length,
    },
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
