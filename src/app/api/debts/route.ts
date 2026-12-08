import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await auth()
  if (!session) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const debts = await prisma.debt.findMany({
    include: {
      sale: {
        select: {
          createdAt: true,
          totalAmount: true,
          items: {
            select: {
              id: true,
              quantity: true,
              sellingPriceAtSale: true,
              product: { select: { name: true } },
            },
          },
          returns: {
            select: {
              createdAt: true,
              items: {
                select: {
                  quantity: true,
                  saleItem: {
                    select: {
                      sellingPriceAtSale: true,
                      product: { select: { name: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
      payments: true,
    },
    orderBy: [{ isPaid: 'asc' }, { createdAt: 'desc' }],
  })

  return NextResponse.json(debts)
}
