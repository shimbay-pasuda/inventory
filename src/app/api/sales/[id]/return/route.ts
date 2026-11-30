import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createReturnSchema } from '@/schemas/return.schema'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

  // Validate return quantities don't exceed sold quantities
  for (const returnItem of body.data.items) {
    const saleItem = sale.items.find((i) => i.id === returnItem.saleItemId)
    if (!saleItem) {
      return NextResponse.json(
        { error: `Sale item ${returnItem.saleItemId} not found` },
        { status: 404 }
      )
    }
    if (returnItem.quantity > saleItem.quantity) {
      return NextResponse.json(
        { error: `Return quantity exceeds sold quantity for item ${returnItem.saleItemId}` },
        { status: 409 }
      )
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    // Restore stock — add back to the most recent batch of that product (reverse FIFO)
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

    return tx.return.create({
      data: {
        saleId,
        processedBy: session.user.id,
        items: { create: body.data.items },
      },
      include: { items: true },
    })
  })

  return NextResponse.json(result, { status: 201 })
}
