import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createStockBatchSchema } from '@/schemas/stock.schema'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = createStockBatchSchema.safeParse(await req.json())
  if (!body.success) {
    return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  }

  const { productId, purchasePrice, quantity, sellingPrice } = body.data

  const product = await prisma.product.findUnique({ where: { id: productId } })
  if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 })

  const [batch] = await prisma.$transaction([
    prisma.stockBatch.create({
      data: { productId, purchasePrice, quantity, remainingQuantity: quantity },
    }),
    prisma.product.update({
      where: { id: productId },
      data: { sellingPrice },
    }),
  ])

  revalidatePath('/admin', 'layout')
  revalidatePath('/sell', 'layout')
  return NextResponse.json(batch, { status: 201 })
}

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const batches = await prisma.stockBatch.findMany({
    include: { product: { select: { name: true } } },
    orderBy: { receivedAt: 'desc' },
  })

  return NextResponse.json(batches)
}
