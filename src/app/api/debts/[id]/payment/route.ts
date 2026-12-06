import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params

  let body: { amount: unknown; paymentMethod: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const { amount, paymentMethod } = body

  if (typeof amount !== 'number' || amount <= 0) {
    return NextResponse.json({ error: 'amount must be a positive number' }, { status: 400 })
  }
  if (paymentMethod !== 'CASH' && paymentMethod !== 'TRANSFER') {
    return NextResponse.json({ error: 'paymentMethod must be CASH or TRANSFER' }, { status: 400 })
  }

  const debt = await prisma.debt.findUnique({
    where: { id },
    include: { payments: true },
  })
  if (!debt) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (debt.isPaid) return NextResponse.json({ error: 'Already fully paid' }, { status: 400 })

  const totalPaid = debt.payments.reduce((sum, p) => sum + p.amount, 0)
  const remaining = debt.amount - totalPaid

  if (amount > remaining) {
    return NextResponse.json(
      { error: `Amount exceeds remaining balance of ${remaining}` },
      { status: 400 }
    )
  }

  const newTotalPaid = totalPaid + amount
  const nowFullyPaid = newTotalPaid >= debt.amount

  const [, updated] = await prisma.$transaction([
    prisma.debtPayment.create({
      data: {
        debtId: id,
        amount,
        paymentMethod,
      },
    }),
    prisma.debt.update({
      where: { id },
      data: nowFullyPaid ? { isPaid: true, paidAt: new Date() } : {},
      include: { payments: true },
    }),
  ])

  return NextResponse.json(updated)
}
