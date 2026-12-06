import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const returns = await prisma.return.findMany({
    include: {
      items: {
        include: {
          saleItem: { include: { product: { select: { name: true } } } },
        },
      },
      sale: { select: { id: true, createdAt: true } },
      processor: { select: { email: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })

  return NextResponse.json(returns)
}
