import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createSaleSchema } from '@/schemas/sale.schema'
import { ApiError, withErrorHandler } from '@/lib/api-error'
import { dateRangeQuerySchema } from '@/schemas/date-range.schema'
import { invalidateCacheTags } from '@/lib/cache'

function hasPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === code
  )
}

function isSerializationFailure(error: unknown): boolean {
  // Postgres error 40001: could not serialize access due to concurrent update
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as { message: unknown }).message === 'string' &&
    (error as { message: string }).message.includes('could not serialize')
  )
}

export async function POST(req: NextRequest) {
  return withErrorHandler(async () => {
    const session = await auth()
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = createSaleSchema.safeParse(await req.json())
    if (!body.success) {
      return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
    }

    const { items, paymentMethod, idempotencyKey, debtorName, debtorPhone } = body.data

    const existing = await prisma.sale.findUnique({
      where: { idempotencyKey },
      include: { items: { include: { product: { select: { name: true } } } } },
    })
    if (existing) {
      if (existing.sellerId !== session.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
      return NextResponse.json(existing)
    }

    let sale
    try {
      sale = await prisma.$transaction(
        async (tx) => {
          const productIds = items.map((i) => i.productId)
          const products = await tx.product.findMany({
            where: { id: { in: productIds } },
            include: {
              stockBatches: {
                where: { remainingQuantity: { gt: 0 } },
                orderBy: { receivedAt: 'asc' },
              },
            },
          })

          for (const item of items) {
            const product = products.find((p) => p.id === item.productId)
            if (!product) {
              throw new ApiError('Product not found', 404)
            }
            const available = product.stockBatches.reduce(
              (sum, batch) => sum + batch.remainingQuantity,
              0
            )
            if (available < item.quantity) {
              throw new ApiError(
                `Insufficient stock for "${product.name}". Available: ${available}`,
                409
              )
            }
          }

          const saleItems: Array<{
            productId: string
            quantity: number
            sellingPriceAtSale: number
            purchaseCostAtSale: number
          }> = []

          for (const item of items) {
            const product = products.find((p) => p.id === item.productId)!
            let remaining = item.quantity
            let purchaseCostAtSale = 0

            for (const batch of product.stockBatches) {
              if (remaining === 0) break
              const deduct = Math.min(batch.remainingQuantity, remaining)
              await tx.stockBatch.update({
                where: { id: batch.id },
                data: { remainingQuantity: batch.remainingQuantity - deduct },
              })
              purchaseCostAtSale += batch.purchasePrice * deduct
              remaining -= deduct
            }

            saleItems.push({
              productId: item.productId,
              quantity: item.quantity,
              sellingPriceAtSale: product.sellingPrice,
              purchaseCostAtSale,
            })
          }

          const totalAmount = saleItems.reduce(
            (sum, item) => sum + item.sellingPriceAtSale * item.quantity,
            0
          )

          return tx.sale.create({
            data: {
              sellerId: session.user.id,
              paymentMethod,
              totalAmount,
              idempotencyKey,
              items: { create: saleItems },
              ...(paymentMethod === 'DEBT' && {
                debt: {
                  create: {
                    debtorName: debtorName!,
                    debtorPhone: debtorPhone!,
                    amount: totalAmount,
                  },
                },
              }),
            },
            include: {
              items: { include: { product: { select: { name: true } } } },
            },
          })
        },
        { isolationLevel: 'Serializable' }
      )
    } catch (error) {
      if (isSerializationFailure(error)) {
        return NextResponse.json(
          { error: 'Конфликт: попробуйте ещё раз' },
          { status: 409 }
        )
      }
      if (!hasPrismaErrorCode(error, 'P2002')) throw error

      const existing = await prisma.sale.findUnique({
        where: { idempotencyKey },
        include: { items: { include: { product: { select: { name: true } } } } },
      })
      if (!existing) throw error
      if (existing.sellerId !== session.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
      return NextResponse.json(existing)
    }

    invalidateCacheTags('products', 'stock', 'dashboard', 'sales')
    return NextResponse.json(sale, { status: 201 })
  })
}

export async function GET(req: NextRequest) {
  return withErrorHandler(async () => {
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

    const sales = await prisma.sale.findMany({
      where: {
        createdAt: {
          gte: query.data.from ? new Date(query.data.from) : undefined,
          lte: query.data.to ? new Date(query.data.to) : undefined,
        },
      },
      include: {
        seller: { select: { email: true } },
        items: { include: { product: { select: { name: true } } } },
        debt: { select: { debtorName: true, debtorPhone: true, isPaid: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })

    return NextResponse.json(sales)
  })
}
