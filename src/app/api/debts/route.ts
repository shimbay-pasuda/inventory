import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const debts = await prisma.debt.findMany({
    include: {
      sale: { select: { createdAt: true, totalAmount: true } },
      payments: true,
    },
    orderBy: [{ isPaid: 'asc' }, { createdAt: 'desc' }],
  })

  return NextResponse.json(debts)
}
