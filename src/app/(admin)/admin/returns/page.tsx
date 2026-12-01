
import { connection } from 'next/server'
import { prisma } from '@/lib/prisma'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export default async function ReturnsPage() {
  await connection()

  const returns = await prisma.return.findMany({
    include: {
      items: {
        include: {
          saleItem: {
            include: {
              product: { select: { name: true } },
            },
          },
        },
      },
      sale: { select: { id: true, createdAt: true } },
      processor: { select: { email: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  const serialized = returns.map((r) => ({
    id: r.id,
    createdAt: r.createdAt.toISOString(),
    saleId: r.sale.id,
    saleCreatedAt: r.sale.createdAt.toISOString(),
    processorEmail: r.processor.email,
    items: r.items.map((item) => ({
      id: item.id,
      productName: item.saleItem.product.name,
      quantity: item.quantity,
    })),
  }))

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Возвраты</h1>
        <p className="text-sm text-gray-500 mt-0.5">{serialized.length} записей</p>
      </div>

      <div className="bg-white rounded-xl ring-1 ring-foreground/10 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Дата
              </TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                ID продажи
              </TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Возвращённые товары
              </TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Обработал
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {serialized.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-sm text-gray-400 py-10">
                  Возвратов нет
                </TableCell>
              </TableRow>
            )}
            {serialized.map((r) => (
              <TableRow key={r.id} className="hover:bg-gray-50">
                <TableCell className="text-sm text-gray-600">
                  {new Date(r.createdAt).toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </TableCell>
                <TableCell className="text-sm font-mono text-gray-700">
                  {r.saleId.slice(0, 8)}…
                </TableCell>
                <TableCell className="text-sm text-gray-700">
                  {r.items.map((item) => (
                    <span key={item.id} className="block">
                      {item.productName} &times; {item.quantity}
                    </span>
                  ))}
                </TableCell>
                <TableCell className="text-sm text-gray-600">{r.processorEmail}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
