import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params

  const debt = await prisma.debt.findUnique({ where: { id } })
  if (!debt) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (debt.isPaid) return NextResponse.json({ error: 'Already paid' }, { status: 400 })

  const updated = await prisma.debt.update({
    where: { id },
    data: { isPaid: true, paidAt: new Date() },
  })

  return NextResponse.json(updated)
}
