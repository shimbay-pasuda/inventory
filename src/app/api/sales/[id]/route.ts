import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  const sale = await prisma.sale.findUnique({
    where: { id },
    include: {
      seller: { select: { email: true } },
      items: { include: { product: { select: { name: true } } } },
      returns: { include: { items: true } },
    },
  })

  if (!sale) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (session.user.role !== 'ADMIN' && sale.sellerId !== session.user.id) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  return NextResponse.json(sale)
}
