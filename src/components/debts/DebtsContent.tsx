'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'

type DebtPayment = {
  id: string
  debtId: string
  amount: number
  paymentMethod: 'CASH' | 'TRANSFER'
  createdAt: string
}

type SaleReturnItem = {
  quantity: number
  saleItem: { sellingPriceAtSale: number; product: { name: string } }
}

type SaleReturn = {
  createdAt: string
  items: SaleReturnItem[]
}

type DebtRow = {
  id: string
  debtorName: string
  debtorPhone: string
  amount: number
  isPaid: boolean
  paidAt: string | null
  createdAt: string
  sale: {
    createdAt: string
    totalAmount: number
    items: Array<{ id: string; quantity: number; sellingPriceAtSale: number; product: { name: string } }>
    returns: SaleReturn[]
  }
  payments: DebtPayment[]
}

function fmt(n: number) {
  return n.toLocaleString('ru-RU') + ' сум'
}

function getTotalPaid(debt: DebtRow) {
  return debt.payments.reduce((s, p) => s + p.amount, 0)
}

function getRemaining(debt: DebtRow) {
  return debt.amount - getTotalPaid(debt)
}

export function DebtsContent() {
  const queryClient = useQueryClient()

  const [modalDebt, setModalDebt] = useState<DebtRow | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState<'CASH' | 'TRANSFER'>('CASH')
  const [submitting, setSubmitting] = useState(false)
  const [showItems, setShowItems] = useState(false)

  const { data: debts = [], isLoading } = useQuery<DebtRow[]>({
    queryKey: ['debts'],
    queryFn: () => fetch('/api/debts').then((r) => r.json()),
  })

  const unpaidDebts = debts.filter((d) => !d.isPaid)
  const unpaidTotal = unpaidDebts.reduce((s, d) => s + getRemaining(d), 0)
  const unpaidCount = unpaidDebts.length

  function openModal(debt: DebtRow) {
    setModalDebt(debt)
    setPayAmount('')
    setPayMethod('CASH')
  }

  function closeModal() {
    setModalDebt(null)
    setPayAmount('')
    setPayMethod('CASH')
    setShowItems(false)
  }

  async function submitPayment() {
    if (!modalDebt) return
    const amt = parseInt(payAmount, 10)
    if (isNaN(amt) || amt <= 0) { toast.error('Введите корректную сумму'); return }
    const remaining = getRemaining(modalDebt)
    if (amt > remaining) { toast.error(`Сумма превышает остаток: ${fmt(remaining)}`); return }

    setSubmitting(true)
    try {
      const res = await fetch(`/api/debts/${modalDebt.id}/payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: amt, paymentMethod: payMethod }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        toast.error((err as { error?: string }).error ?? 'Ошибка')
        return
      }
      toast.success(amt >= remaining ? 'Долг полностью погашен' : 'Платёж внесён')
      queryClient.invalidateQueries({ queryKey: ['debts'] })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      closeModal()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      {/* Summary */}
      {!isLoading && unpaidCount > 0 && (
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-red-50 border border-red-200 rounded-lg mb-4">
          <span className="text-sm font-semibold text-red-700">{fmt(unpaidTotal)}</span>
          <span className="text-xs text-red-500">{unpaidCount} непогашенных</span>
        </div>
      )}

      <div className="bg-white rounded-xl ring-1 ring-foreground/10 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Дата</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Имя</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Телефон</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-right">Сумма</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Статус</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow><TableCell colSpan={6} className="text-center text-sm text-gray-400 py-10">Загрузка...</TableCell></TableRow>
            )}
            {!isLoading && debts.length === 0 && (
              <TableRow><TableCell colSpan={6} className="text-center text-sm text-gray-400 py-10">Долгов нет</TableCell></TableRow>
            )}
            {debts.map((d) => {
              const totalPaid = getTotalPaid(d)
              const remaining = d.amount - totalPaid
              const isPartial = !d.isPaid && totalPaid > 0
              return (
                <TableRow key={d.id} className={d.isPaid ? 'opacity-50 hover:bg-gray-50' : 'hover:bg-gray-50'}>
                  <TableCell className="text-sm text-gray-600 whitespace-nowrap">
                    {new Date(d.createdAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
                  </TableCell>
                  <TableCell className="text-sm font-medium text-gray-900">{d.debtorName}</TableCell>
                  <TableCell className="text-sm text-gray-600 font-mono">{d.debtorPhone}</TableCell>
                  <TableCell className="text-sm font-semibold text-gray-900 text-right">
                    <div>{fmt(d.amount)}</div>
                    {isPartial && <div className="text-xs font-normal text-amber-600">остаток {fmt(remaining)}</div>}
                  </TableCell>
                  <TableCell>
                    {d.isPaid
                      ? <Badge variant="secondary" className="bg-emerald-50 text-emerald-700 border-0">Оплачено</Badge>
                      : isPartial
                        ? <Badge variant="secondary" className="bg-amber-50 text-amber-700 border-0">Частично</Badge>
                        : <Badge variant="secondary" className="bg-red-50 text-red-600 border-0">Не оплачено</Badge>
                    }
                  </TableCell>
                  <TableCell>
                    <Button
                      size="sm" variant="ghost"
                      onClick={() => openModal(d)}
                      className="text-xs text-gray-500 hover:text-gray-900"
                    >
                      Подробнее
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      {/* Detail + payment modal */}
      <Dialog open={modalDebt !== null} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent style={{ maxWidth: '28rem' }}>
          <DialogHeader>
            <DialogTitle>{modalDebt?.debtorName}</DialogTitle>
            {modalDebt && (
              <p className="text-sm text-gray-500">
                {modalDebt.debtorPhone} · продажа {new Date(modalDebt.sale.createdAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
            )}
          </DialogHeader>

          {modalDebt && (
            <div className="space-y-4">
              {/* Summary row */}
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">Итого</span>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setShowItems((v) => !v)}
                    className="text-xs text-blue-500 hover:text-blue-700 underline-offset-2 hover:underline"
                  >
                    {showItems ? 'Скрыть товары' : 'Что купил?'}
                  </button>
                  <span className="font-semibold">{fmt(modalDebt.amount)}</span>
                </div>
              </div>

              {showItems && (
                <div className="space-y-1 bg-gray-50 rounded-lg px-3 py-2">
                  {modalDebt.sale.items.map((item, i) => (
                    <div key={i} className="flex justify-between text-sm">
                      <span className="text-gray-700">{item.product.name} × {item.quantity}</span>
                      <span className="text-gray-500 tabular-nums">{fmt(item.sellingPriceAtSale * item.quantity)}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Unified timeline: original sale + returns + payments */}
              {(() => {
                // Build timeline events
                type Event =
                  | { kind: 'sale'; date: string; amount: number }
                  | { kind: 'return'; date: string; amount: number; items: string }
                  | { kind: 'payment'; date: string; amount: number; method: string }

                const events: Event[] = []

                // Original sale
                events.push({ kind: 'sale', date: modalDebt.sale.createdAt, amount: modalDebt.sale.totalAmount })

                // Returns
                for (const ret of modalDebt.sale.returns) {
                  const returnAmt = ret.items.reduce(
                    (s, i) => s + i.quantity * i.saleItem.sellingPriceAtSale, 0
                  )
                  const itemNames = ret.items
                    .map((i) => `${i.saleItem.product.name} ×${i.quantity}`)
                    .join(', ')
                  events.push({ kind: 'return', date: ret.createdAt, amount: returnAmt, items: itemNames })
                }

                // Payments
                for (const p of modalDebt.payments) {
                  events.push({ kind: 'payment', date: p.createdAt, amount: p.amount, method: p.paymentMethod === 'CASH' ? 'Наличные' : 'Перевод' })
                }

                events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

                if (events.length <= 1) return null // only the sale itself, nothing interesting yet

                return (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">История</p>
                    {events.map((e, i) => (
                      <div key={i} className={`flex items-start justify-between text-sm rounded-lg px-3 py-2 gap-2 ${
                        e.kind === 'sale' ? 'bg-gray-50' :
                        e.kind === 'return' ? 'bg-amber-50' : 'bg-emerald-50'
                      }`}>
                        <div className="min-w-0">
                          {e.kind === 'sale' && (
                            <span className="text-gray-600">Продажа</span>
                          )}
                          {e.kind === 'return' && (
                            <span className="text-amber-700">
                              Возврат
                              {e.items && <span className="text-amber-500 font-normal ml-1 text-xs">{e.items}</span>}
                            </span>
                          )}
                          {e.kind === 'payment' && (
                            <span className="text-emerald-700">
                              Оплата <span className="text-emerald-500 text-xs font-normal">{(e as { method: string }).method}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <span className={`font-medium tabular-nums ${
                            e.kind === 'return' ? 'text-amber-700' :
                            e.kind === 'payment' ? 'text-emerald-700' : 'text-gray-700'
                          }`}>
                            {e.kind === 'return' ? '−' : e.kind === 'payment' ? '−' : ''}{fmt(e.amount)}
                          </span>
                          <div className="text-xs text-gray-400">
                            {new Date(e.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}{' '}
                            {new Date(e.date).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              })()}

              {!modalDebt.isPaid && (
                <>
                  <Separator />
                  <div className="flex justify-between text-sm font-semibold">
                    <span className="text-gray-500">К оплате</span>
                    <span className="text-red-600">{fmt(getRemaining(modalDebt))}</span>
                  </div>

                  {/* New payment form */}
                  <div className="space-y-3">
                    <div>
                      <label className="text-sm font-medium text-gray-700 block mb-1.5">Сумма оплаты</label>
                      <Input
                        type="number" min={1} max={getRemaining(modalDebt)}
                        placeholder={`макс. ${getRemaining(modalDebt)}`}
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button" size="sm"
                        variant={payMethod === 'CASH' ? 'default' : 'outline'}
                        onClick={() => setPayMethod('CASH')}
                        className="flex-1"
                      >Наличные</Button>
                      <Button
                        type="button" size="sm"
                        variant={payMethod === 'TRANSFER' ? 'default' : 'outline'}
                        onClick={() => setPayMethod('TRANSFER')}
                        className="flex-1"
                      >Перевод</Button>
                    </div>
                  </div>
                </>
              )}

              {modalDebt.isPaid && (
                <div className="text-center text-sm text-emerald-600 font-medium py-2">
                  ✓ Долг полностью погашен
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={closeModal} disabled={submitting}>
              {modalDebt?.isPaid ? 'Закрыть' : 'Отмена'}
            </Button>
            {!modalDebt?.isPaid && (
              <Button onClick={submitPayment} disabled={submitting || !payAmount}>
                {submitting ? '...' : 'Сохранить'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
