import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createReturnSchema } from '@/schemas/return.schema'
import { ApiError, withErrorHandler } from '@/lib/api-error'
import { invalidateCacheTags } from '@/lib/cache'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorHandler(async () => {
    const session = await auth()
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { id: saleId } = await params

    const body = createReturnSchema.safeParse(await req.json())
    if (!body.success) {
      return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
    }

    const sale = await prisma.sale.findUnique({
      where: { id: saleId },
      include: { items: true },
    })
    if (!sale) return NextResponse.json({ error: 'Sale not found' }, { status: 404 })
    if (session.user.role !== 'ADMIN' && sale.sellerId !== session.user.id) {
      return NextResponse.json({ error: 'Sale not found' }, { status: 404 })
    }

    // Validate requested items exist in the sale
    for (const returnItem of body.data.items) {
      const saleItem = sale.items.find((i) => i.id === returnItem.saleItemId)
      if (!saleItem) {
        return NextResponse.json({ error: 'Sale item not found' }, { status: 404 })
      }
    }

    const result = await prisma.$transaction(
      async (tx) => {
        // Load previously returned quantities per sale item (inside tx for consistent read)
        const previousReturns = await tx.returnItem.groupBy({
          by: ['saleItemId'],
          where: { saleItemId: { in: body.data.items.map((i) => i.saleItemId) } },
          _sum: { quantity: true },
        })

        const alreadyReturned = new Map(
          previousReturns.map((r) => [r.saleItemId, r._sum.quantity ?? 0])
        )

        for (const returnItem of body.data.items) {
          const saleItem = sale.items.find((i) => i.id === returnItem.saleItemId)!
          const previousQty = alreadyReturned.get(returnItem.saleItemId) ?? 0
          const totalAfterReturn = previousQty + returnItem.quantity

          if (totalAfterReturn > saleItem.quantity) {
            throw new ApiError(
              `Return quantity exceeds original. Sold: ${saleItem.quantity}, already returned: ${previousQty}, requested: ${returnItem.quantity}`,
              409
            )
          }
        }

        // Restore stock — add back to the most recent batch (reverse FIFO)
        for (const returnItem of body.data.items) {
          const saleItem = sale.items.find((i) => i.id === returnItem.saleItemId)!
          const latestBatch = await tx.stockBatch.findFirst({
            where: { productId: saleItem.productId },
            orderBy: { receivedAt: 'desc' },
          })
          if (latestBatch) {
            await tx.stockBatch.update({
              where: { id: latestBatch.id },
              data: { remainingQuantity: latestBatch.remainingQuantity + returnItem.quantity },
            })
          }
        }

        const created = await tx.return.create({
          data: {
            saleId,
            processedBy: session.user.id,
            items: { create: body.data.items },
          },
          include: { items: true },
        })

        // Q4: If this was a DEBT sale, reduce the outstanding debt amount
        if (sale.paymentMethod === 'DEBT') {
          const debt = await tx.debt.findUnique({
            where: { saleId },
            include: { payments: true },
          })
          if (debt) {
            const returnedValue = body.data.items.reduce((sum, retItem) => {
              const saleItem = sale.items.find((i) => i.id === retItem.saleItemId)!
              return sum + retItem.quantity * saleItem.sellingPriceAtSale
            }, 0)
            const newAmount = Math.max(0, debt.amount - returnedValue)
            const totalPaid = debt.payments.reduce((sum, p) => sum + p.amount, 0)
            await tx.debt.update({
              where: { id: debt.id },
              data: {
                amount: newAmount,
                ...(totalPaid >= newAmount && !debt.isPaid
                  ? { isPaid: true, paidAt: new Date() }
                  : {}),
              },
            })
          }
        }

        return created
      },
      { isolationLevel: 'Serializable' }
    )

    invalidateCacheTags('products', 'stock', 'dashboard', 'sales', 'returns')
    return NextResponse.json(result, { status: 201 })
  })
}
