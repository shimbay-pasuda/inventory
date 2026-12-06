'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ProcessReturnModal } from '@/components/admin/ProcessReturnModal'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { Printer, Search, RotateCcw } from 'lucide-react'

type SaleRow = {
  id: string
  createdAt: string
  paymentMethod: 'CASH' | 'TRANSFER' | 'DEBT'
  totalAmount: number
  seller: { email: string }
  items: Array<{
    id: string
    product: { name: string }
    quantity: number
    sellingPriceAtSale: number
  }>
  debt: { debtorName: string; debtorPhone: string; isPaid: boolean } | null
}

function fmt(n: number) {
  return n.toLocaleString('ru-RU') + ' сум'
}

const paymentLabel: Record<SaleRow['paymentMethod'], string> = {
  CASH: 'Наличные',
  TRANSFER: 'Перевод',
  DEBT: 'В долг',
}

const paymentStyle: Record<SaleRow['paymentMethod'], string> = {
  CASH: 'bg-emerald-50 text-emerald-700 border-0',
  TRANSFER: 'bg-blue-50 text-blue-700 border-0',
  DEBT: 'bg-red-50 text-red-600 border-0',
}

export function SalesTable() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [appliedFrom, setAppliedFrom] = useState('')
  const [appliedTo, setAppliedTo] = useState('')
  const [returnSale, setReturnSale] = useState<SaleRow | null>(null)

  const { data: rows = [], isLoading } = useQuery<SaleRow[]>({
    queryKey: ['sales', appliedFrom, appliedTo],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (appliedFrom) params.set('from', new Date(`${appliedFrom}T00:00:00`).toISOString())
      if (appliedTo) params.set('to', new Date(`${appliedTo}T23:59:59.999`).toISOString())
      const res = await fetch(`/api/sales?${params}`)
      if (!res.ok) throw new Error('Ошибка загрузки')
      return res.json()
    },
  })

  const total = rows.reduce((s, r) => s + r.totalAmount, 0)

  return (
    <>
    <ProcessReturnModal sale={returnSale} onClose={() => setReturnSale(null)} />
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
        <Button onClick={() => { setAppliedFrom(from); setAppliedTo(to) }} disabled={isLoading} variant="outline">
          <Search className="size-4" />
          {isLoading ? 'Загрузка...' : 'Показать'}
        </Button>
        {(appliedFrom || appliedTo) && (
          <Button
            variant="ghost"
            className="text-gray-400 hover:text-gray-700"
            onClick={() => { setFrom(''); setTo(''); setAppliedFrom(''); setAppliedTo('') }}
          >
            Сбросить
          </Button>
        )}
        {rows.length > 0 && (
          <span className="text-sm text-gray-500 self-end pb-0.5">
            {rows.length} продаж — итого {fmt(total)}
          </span>
        )}
      </div>

      <div className="bg-white rounded-xl ring-1 ring-foreground/10 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Дата и время</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Продавец</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Товары</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-right">Сумма</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Оплата</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-sm text-gray-400 py-10">Загрузка...</TableCell>
              </TableRow>
            )}
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-sm text-gray-400 py-10">Продаж нет</TableCell>
              </TableRow>
            )}
            {rows.map((sale) => (
              <TableRow key={sale.id} className="hover:bg-gray-50 align-top">
                <TableCell className="text-sm text-gray-600 whitespace-nowrap">
                  <div>
                    {new Date(sale.createdAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>
                  <div className="text-xs text-gray-400">
                    {new Date(sale.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </TableCell>
                <TableCell className="text-sm text-gray-600">
                  {sale.seller.email.split('@')[0]}
                </TableCell>
                <TableCell className="text-sm text-gray-800">
                  <div className="flex flex-col gap-0.5">
                    {sale.items.map((item) => (
                      <span key={item.id}>
                        {item.product.name} × {item.quantity}
                      </span>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-sm font-semibold text-gray-900 text-right whitespace-nowrap">
                  {fmt(sale.totalAmount)}
                </TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1">
                    <Badge variant="secondary" className={paymentStyle[sale.paymentMethod]}>
                      {paymentLabel[sale.paymentMethod]}
                    </Badge>
                    {sale.debt && (
                      <div className="text-xs text-gray-500 leading-tight">
                        <div className="font-medium text-gray-700">{sale.debt.debtorName}</div>
                        <div className="font-mono">{sale.debt.debtorPhone}</div>
                        {sale.debt.isPaid && (
                          <div className="text-emerald-600 font-medium">✓ погашен</div>
                        )}
                      </div>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost" size="sm"
                      onClick={() => toast.info(`Перепечать чек #${sale.id.slice(-6)}`)}
                      className="text-gray-400 hover:text-gray-700 h-7 w-7 p-0"
                      title="Перепечатать"
                    >
                      <Printer className="size-4" />
                    </Button>
                    <Button
                      variant="ghost" size="sm"
                      onClick={() => setReturnSale(sale)}
                      className="text-gray-400 hover:text-red-600 h-7 w-7 p-0"
                      title="Оформить возврат"
                    >
                      <RotateCcw className="size-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
    </>
  )
}
