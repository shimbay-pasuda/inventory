'use client'

import { useState } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { Printer, Search } from 'lucide-react'

type SaleRow = {
  id: string
  createdAt: string
  paymentMethod: 'CASH' | 'TRANSFER'
  totalAmount: number
  sellerEmail: string
  items: Array<{
    id: string
    productName: string
    quantity: number
    sellingPriceAtSale: number
  }>
}

function fmt(n: number) {
  return n.toLocaleString('ru-RU') + ' сум'
}

export function SalesTable({ initial }: { initial: SaleRow[] }) {
  const [from, setFrom] = useState(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d.toISOString().slice(0, 10)
  })
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10))
  const [rows, setRows] = useState<SaleRow[]>(initial)
  const [loading, setLoading] = useState(false)

  async function fetchSales() {
    setLoading(true)
    try {
      const params = new URLSearchParams({ from, to: to + 'T23:59:59' })
      const res = await fetch(`/api/sales?${params}`)
      if (!res.ok) { toast.error('Ошибка загрузки'); return }
      const data = await res.json()
      setRows(
        data.map((s: {
          id: string
          createdAt: string
          paymentMethod: 'CASH' | 'TRANSFER'
          totalAmount: number
          seller: { email: string }
          items: Array<{
            id: string
            product: { name: string }
            quantity: number
            sellingPriceAtSale: number
          }>
        }) => ({
          id: s.id,
          createdAt: s.createdAt,
          paymentMethod: s.paymentMethod,
          totalAmount: s.totalAmount,
          sellerEmail: s.seller.email,
          items: s.items.map((i) => ({
            id: i.id,
            productName: i.product.name,
            quantity: i.quantity,
            sellingPriceAtSale: i.sellingPriceAtSale,
          })),
        }))
      )
    } finally {
      setLoading(false)
    }
  }

  function handleReprint(sale: SaleRow) {
    toast.info(`Перепечать чек #${sale.id.slice(-6)}`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="text-xs font-medium text-gray-500 block mb-1">От</label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-500 block mb-1">До</label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
        </div>
        <Button onClick={fetchSales} disabled={loading} variant="outline">
          <Search className="size-4" />
          {loading ? 'Загрузка...' : 'Показать'}
        </Button>
        {rows.length > 0 && (
          <span className="text-sm text-gray-500 self-end pb-0.5">
            {rows.length} продаж — итого {fmt(rows.reduce((s, r) => s + r.totalAmount, 0))}
          </span>
        )}
      </div>

      <div className="bg-white rounded-xl ring-1 ring-foreground/10 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Время</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Товары</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-right">Сумма</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Оплата</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-sm text-gray-400 py-10">
                  Продаж нет
                </TableCell>
              </TableRow>
            )}
            {rows.map((sale) => (
              <TableRow key={sale.id} className="hover:bg-gray-50 align-top">
                <TableCell className="text-sm text-gray-600 whitespace-nowrap">
                  {new Date(sale.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                </TableCell>
                <TableCell className="text-sm text-gray-800">
                  <div className="flex flex-col gap-0.5">
                    {sale.items.map((item) => (
                      <span key={item.id}>
                        {item.productName} × {item.quantity}
                      </span>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-sm font-semibold text-gray-900 text-right whitespace-nowrap">
                  {fmt(sale.totalAmount)}
                </TableCell>
                <TableCell>
                  <Badge
                    variant="secondary"
                    className={
                      sale.paymentMethod === 'CASH'
                        ? 'bg-emerald-50 text-emerald-700 border-0'
                        : 'bg-blue-50 text-blue-700 border-0'
                    }
                  >
                    {sale.paymentMethod === 'CASH' ? 'Наличные' : 'Перевод'}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleReprint(sale)}
                    className="text-gray-400 hover:text-gray-700"
                  >
                    <Printer className="size-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
