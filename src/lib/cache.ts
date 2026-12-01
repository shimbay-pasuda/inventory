import { unstable_cache } from 'next/cache'
import { prisma } from '@/lib/prisma'

export const getProducts = unstable_cache(
  async () =>
    prisma.product.findMany({
      include: { stockBatches: { select: { remainingQuantity: true } } },
      orderBy: { name: 'asc' },
    }),
  ['products'],
  { revalidate: 15, tags: ['products', 'stock'] }
)

export const getStockBatches = unstable_cache(
  async () =>
    prisma.stockBatch.findMany({
      include: { product: { select: { id: true, name: true, sellingPrice: true } } },
      orderBy: { receivedAt: 'desc' },
    }),
  ['stock-batches'],
  { revalidate: 15, tags: ['stock'] }
)

export const getDashboardData = unstable_cache(
  async () => {
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)

    return prisma.$transaction([
      prisma.sale.findMany({
        where: { createdAt: { gte: startOfToday } },
        include: { items: true },
      }),
      prisma.product.findMany({
        include: { stockBatches: { select: { remainingQuantity: true } } },
      }),
    ])
  },
  ['dashboard'],
  { revalidate: 15, tags: ['dashboard', 'stock', 'sales'] }
)

export const getSalesHistory = unstable_cache(
  async (from?: string, to?: string) =>
    prisma.sale.findMany({
      where: {
        createdAt: {
          gte: from ? new Date(from) : undefined,
          lte: to ? new Date(to) : undefined,
        },
      },
      include: {
        seller: { select: { email: true } },
        items: { include: { product: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
  ['sales-history'],
  { revalidate: 15, tags: ['sales'] }
)

export const getReturns = unstable_cache(
  async () =>
    prisma.return.findMany({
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
    }),
  ['returns'],
  { revalidate: 15, tags: ['returns'] }
)
