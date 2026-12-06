'use client'

import { useQuery } from '@tanstack/react-query'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

type ReturnRow = {
  id: string
  createdAt: string
  sale: { id: string; createdAt: string }
  processor: { email: string }
  items: Array<{
    id: string
    quantity: number
    saleItem: { product: { name: string } }
  }>
}

export default function ReturnsPage() {
  const { data: returns = [], isLoading } = useQuery<ReturnRow[]>({
    queryKey: ['returns'],
    queryFn: () => fetch('/api/returns').then((r) => r.json()),
  })

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Возвраты</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {isLoading ? '...' : `${returns.length} записей`}
        </p>
      </div>

      <div className="bg-white rounded-xl ring-1 ring-foreground/10 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Дата</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">ID продажи</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Возвращённые товары</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Обработал</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-sm text-gray-400 py-10">
                  Загрузка...
                </TableCell>
              </TableRow>
            )}
            {!isLoading && returns.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-sm text-gray-400 py-10">
                  Возвратов нет
                </TableCell>
              </TableRow>
            )}
            {returns.map((r) => (
              <TableRow key={r.id} className="hover:bg-gray-50">
                <TableCell className="text-sm text-gray-600">
                  {new Date(r.createdAt).toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </TableCell>
                <TableCell className="text-sm font-mono text-gray-700">
                  {r.sale.id.slice(0, 8)}…
                </TableCell>
                <TableCell className="text-sm text-gray-700">
                  {r.items.map((item) => (
                    <span key={item.id} className="block">
                      {item.saleItem.product.name} &times; {item.quantity}
                    </span>
                  ))}
                </TableCell>
                <TableCell className="text-sm text-gray-600">{r.processor.email}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
