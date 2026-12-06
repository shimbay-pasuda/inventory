import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createStockBatchSchema } from '@/schemas/stock.schema'
import { invalidateCacheTags } from '@/lib/cache'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = createStockBatchSchema.safeParse(await req.json())
  if (!body.success) {
    return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  }

  const { productId, purchasePrice, quantity, sellingPrice, shipmentId: inputShipmentId } = body.data

  const product = await prisma.product.findUnique({ where: { id: productId } })
  if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 })

  const result = await prisma.$transaction(async (tx) => {
    // Create a new shipment if none provided
    let shipmentId = inputShipmentId
    if (!shipmentId) {
      const shipment = await tx.shipment.create({ data: {} })
      shipmentId = shipment.id
    }

    const batch = await tx.stockBatch.create({
      data: { productId, purchasePrice, quantity, remainingQuantity: quantity, shipmentId },
    })

    await tx.product.update({
      where: { id: productId },
      data: { sellingPrice },
    })

    return { batch, shipmentId }
  })

  invalidateCacheTags('products', 'stock', 'dashboard')
  return NextResponse.json(result, { status: 201 })
}

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const batches = await prisma.stockBatch.findMany({
    include: { product: { select: { id: true, name: true, sellingPrice: true } } },
    orderBy: { receivedAt: 'desc' },
  })

  return NextResponse.json(batches)
}
