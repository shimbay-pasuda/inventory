import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { updateStockBatchSchema } from '@/schemas/stock.schema'
import { invalidateCacheTags } from '@/lib/cache'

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

  const { purchasePrice, sellingPrice, quantity } = body.data

  if (!purchasePrice && !sellingPrice && !quantity) {
    return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
  }

  const batch = await prisma.stockBatch.findUnique({ where: { id } })
  if (!batch) return NextResponse.json({ error: 'Batch not found' }, { status: 404 })

  // Quantity adjustment: keep remainingQuantity consistent
  let newRemainingQuantity = batch.remainingQuantity
  if (quantity !== undefined) {
    const sold = batch.quantity - batch.remainingQuantity
    newRemainingQuantity = quantity - sold
    if (newRemainingQuantity < 0) {
      return NextResponse.json(
        { error: `Нельзя: уже продано ${sold} шт., новое кол-во должно быть ≥ ${sold}` },
        { status: 409 }
      )
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const updatedBatch = await tx.stockBatch.update({
      where: { id },
      data: {
        ...(purchasePrice && { purchasePrice }),
        ...(quantity !== undefined && { quantity, remainingQuantity: newRemainingQuantity }),
      },
    })
    if (sellingPrice) {
      await tx.product.update({
        where: { id: batch.productId },
        data: { sellingPrice },
      })
    }
    return updatedBatch
  })

  invalidateCacheTags('products', 'stock', 'dashboard')
  return NextResponse.json(updated)
}
