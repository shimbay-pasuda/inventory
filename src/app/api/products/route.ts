import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createProductSchema, productQuerySchema } from '@/schemas/product.schema'
import { MAX_SEARCH_RESULTS } from '@/config/constants'
import type { ProductWithStock } from '@/types'
import { invalidateCacheTags } from '@/lib/cache'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const query = productQuerySchema.safeParse({
    search: req.nextUrl.searchParams.get('search') ?? undefined,
  })
  if (!query.success) return NextResponse.json({ error: 'Invalid query' }, { status: 400 })

  const isAdmin = session.user.role === 'ADMIN'

  const products = await prisma.product.findMany({
    where: query.data.search
      ? { name: { contains: query.data.search, mode: 'insensitive' } }
      : undefined,
    include: { stockBatches: { select: { remainingQuantity: true } } },
    orderBy: { name: 'asc' },
    take: MAX_SEARCH_RESULTS,
  })

  const result: ProductWithStock[] = products
    .map((p) => ({
      id: p.id,
      name: p.name,
      sellingPrice: p.sellingPrice,
      stock: p.stockBatches.reduce((sum, b) => sum + b.remainingQuantity, 0),
    }))
    .filter((p) => isAdmin || p.stock > 0)

  return NextResponse.json(result)
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = createProductSchema.safeParse(await req.json())
  if (!body.success) {
    return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  }

  const product = await prisma.product.create({ data: body.data })
  invalidateCacheTags('products', 'stock', 'dashboard')
  return NextResponse.json(product, { status: 201 })
}
