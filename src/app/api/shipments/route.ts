import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const [shipments, legacyBatches] = await Promise.all([
    prisma.shipment.findMany({
      include: {
        batches: {
          include: { product: { select: { id: true, name: true, sellingPrice: true } } },
          orderBy: { receivedAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    // Old batches with no shipment — group by day on the client
    prisma.stockBatch.findMany({
      where: { shipmentId: null },
      include: { product: { select: { id: true, name: true, sellingPrice: true } } },
      orderBy: { receivedAt: 'desc' },
    }),
  ])

  return NextResponse.json({ shipments, legacyBatches })
}
