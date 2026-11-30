import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createSaleSchema } from '@/schemas/sale.schema'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = createSaleSchema.safeParse(await req.json())
  if (!body.success) {
    return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  }

  const { items, paymentMethod, idempotencyKey } = body.data

  // Idempotency: return existing sale if key already used
  const existing = await prisma.sale.findUnique({
    where: { idempotencyKey },
    include: { items: { include: { product: { select: { name: true } } } } },
  })
  if (existing) return NextResponse.json(existing)

  // Load products and their FIFO batches in one query
  const productIds = items.map((i) => i.productId)
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    include: {
      stockBatches: {
        where: { remainingQuantity: { gt: 0 } },
        orderBy: { receivedAt: 'asc' }, // FIFO: oldest first
      },
    },
  })

  // Validate stock availability
  for (const item of items) {
    const product = products.find((p) => p.id === item.productId)
    if (!product) {
      return NextResponse.json({ error: `Product ${item.productId} not found` }, { status: 404 })
    }
    const available = product.stockBatches.reduce((sum, b) => sum + b.remainingQuantity, 0)
    if (available < item.quantity) {
      return NextResponse.json(
        { error: `Insufficient stock for "${product.name}". Available: ${available}` },
        { status: 409 }
      )
    }
  }

  // Execute sale in a transaction
  const sale = await prisma.$transaction(async (tx) => {
    const saleItems = []

    for (const item of items) {
      const product = products.find((p) => p.id === item.productId)!
      let remaining = item.quantity

      // Deduct from FIFO batches
      for (const batch of product.stockBatches) {
        if (remaining === 0) break
        const deduct = Math.min(batch.remainingQuantity, remaining)
        await tx.stockBatch.update({
          where: { id: batch.id },
          data: { remainingQuantity: batch.remainingQuantity - deduct },
        })
        remaining -= deduct
      }

      saleItems.push({
        productId: item.productId,
        quantity: item.quantity,
        sellingPriceAtSale: product.sellingPrice,
        purchasePriceAtSale: product.stockBatches[0].purchasePrice,
      })
    }

    const totalAmount = saleItems.reduce(
      (sum, i) => sum + i.sellingPriceAtSale * i.quantity,
      0
    )

    return tx.sale.create({
      data: {
        sellerId: session.user.id,
        paymentMethod,
        totalAmount,
        idempotencyKey,
        items: { create: saleItems },
      },
      include: {
        items: { include: { product: { select: { name: true } } } },
      },
    })
  })

  return NextResponse.json(sale, { status: 201 })
}

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const from = req.nextUrl.searchParams.get('from')
  const to = req.nextUrl.searchParams.get('to')

  const sales = await prisma.sale.findMany({
    where: {
      createdAt: {
        gte: from ? new Date(from) : undefined,
        lte: to ? new Date(to) : undefined,
      },
    },
    include: {
      seller: { select: { email: true } },
      items: { include: { product: { select: { name: true } } } },
    },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json(sales)
}
