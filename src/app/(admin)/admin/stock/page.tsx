export const dynamic = 'force-dynamic'

import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import { AddStockModal } from '@/components/stock/AddStockModal'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

function fmt(n: number) {
  return n.toLocaleString('ru-RU') + ' сум'
}

export default async function StockPage() {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') redirect('/login')

  const batches = await prisma.stockBatch.findMany({
    include: { product: { select: { id: true, name: true, sellingPrice: true } } },
    orderBy: { receivedAt: 'desc' },
  })

  const serialized = batches.map((b) => ({
    id: b.id,
    receivedAt: b.receivedAt.toISOString(),
    productName: b.product.name,
    quantity: b.quantity,
    remainingQuantity: b.remainingQuantity,
    purchasePrice: b.purchasePrice,
    sellingPrice: b.product.sellingPrice,
  }))

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Приход товаров</h1>
          <p className="text-sm text-gray-500 mt-0.5">{serialized.length} записей</p>
        </div>
        <AddStockModal />
      </div>

      <div className="bg-white rounded-xl ring-1 ring-foreground/10 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Дата
              </TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Товар
              </TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-right">
                Кол-во
              </TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-right">
                Остаток
              </TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-right">
                Цена закупки
              </TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-right">
                Цена продажи
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {serialized.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-sm text-gray-400 py-10">
                  Записей нет
                </TableCell>
              </TableRow>
            )}
            {serialized.map((b) => (
              <TableRow key={b.id} className="hover:bg-gray-50">
                <TableCell className="text-sm text-gray-600">
                  {new Date(b.receivedAt).toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </TableCell>
                <TableCell className="text-sm font-medium text-gray-900">{b.productName}</TableCell>
                <TableCell className="text-sm text-gray-700 text-right">{b.quantity}</TableCell>
                <TableCell className="text-sm text-right">
                  <span
                    className={
                      b.remainingQuantity === 0
                        ? 'text-red-500'
                        : b.remainingQuantity <= 5
                          ? 'text-amber-500'
                          : 'text-gray-700'
                    }
                  >
                    {b.remainingQuantity}
                  </span>
                </TableCell>
                <TableCell className="text-sm text-gray-700 text-right">{fmt(b.purchasePrice)}</TableCell>
                <TableCell className="text-sm text-gray-700 text-right">{fmt(b.sellingPrice)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
