import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { updateStockBatchSchema } from '@/schemas/stock.schema'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params

  const body = updateStockBatchSchema.safeParse(await req.json())
  if (!body.success) {
    return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  }

  const { purchasePrice, sellingPrice } = body.data

  if (!purchasePrice && !sellingPrice) {
    return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
  }

  const batch = await prisma.stockBatch.findUnique({ where: { id } })
  if (!batch) return NextResponse.json({ error: 'Batch not found' }, { status: 404 })

  const updates: Array<ReturnType<typeof prisma.stockBatch.update | typeof prisma.product.update>> = [
    prisma.stockBatch.update({
      where: { id },
      data: { ...(purchasePrice && { purchasePrice }) },
    }),
  ]

  // Updating selling price also updates the product's current price
  if (sellingPrice) {
    updates.push(
      prisma.product.update({
        where: { id: batch.productId },
        data: { sellingPrice },
      })
    )
  }

  await prisma.$transaction(updates)

  const updated = await prisma.stockBatch.findUnique({
    where: { id },
    include: { product: { select: { name: true, sellingPrice: true } } },
  })

  return NextResponse.json(updated)
}
