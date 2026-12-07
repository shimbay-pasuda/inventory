'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

type DebtPayment = {
  id: string
  debtId: string
  amount: number
  paymentMethod: 'CASH' | 'TRANSFER'
  createdAt: string
}

type DebtRow = {
  id: string
  debtorName: string
  debtorPhone: string
  amount: number
  isPaid: boolean
  paidAt: string | null
  createdAt: string
  sale: { createdAt: string; totalAmount: number }
  payments: DebtPayment[]
}

function fmt(n: number) {
  return n.toLocaleString('ru-RU') + ' сум'
}

function getTotalPaid(debt: DebtRow): number {
  return debt.payments.reduce((s, p) => s + p.amount, 0)
}

function getRemaining(debt: DebtRow): number {
  return debt.amount - getTotalPaid(debt)
}

export default function DebtsPage() {
  const queryClient = useQueryClient()

  const [modalDebt, setModalDebt] = useState<DebtRow | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState<'CASH' | 'TRANSFER'>('CASH')
  const [submitting, setSubmitting] = useState(false)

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
  }

  async function submitPayment() {
    if (!modalDebt) return
    const amt = parseInt(payAmount, 10)
    if (isNaN(amt) || amt <= 0) {
      toast.error('Введите корректную сумму')
      return
    }
    const remaining = getRemaining(modalDebt)
    if (amt > remaining) {
      toast.error(`Сумма превышает остаток: ${fmt(remaining)}`)
      return
    }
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
      const isNowFullyPaid = amt >= remaining
      toast.success(isNowFullyPaid ? 'Долг полностью погашен' : 'Платёж внесён')
      queryClient.invalidateQueries({ queryKey: ['debts'] })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      closeModal()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Долги</h1>
          {!isLoading && unpaidCount > 0 && (
            <div className="mt-1 inline-flex items-center gap-2 px-3 py-1 bg-red-50 border border-red-200 rounded-lg">
              <span className="text-sm font-semibold text-red-700">{fmt(unpaidTotal)}</span>
              <span className="text-xs text-red-500">непогашено всего</span>
            </div>
          )}
          <p className="text-sm text-gray-500 mt-0.5">
            {isLoading ? '...' : `${unpaidCount} непогашенных — ${fmt(unpaidTotal)}`}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl ring-1 ring-foreground/10 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Дата</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Имя</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Телефон</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-right">Сумма</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Статус</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-sm text-gray-400 py-10">Загрузка...</TableCell>
              </TableRow>
            )}
            {!isLoading && debts.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-sm text-gray-400 py-10">Долгов нет</TableCell>
              </TableRow>
            )}
            {debts.map((d) => {
              const totalPaid = getTotalPaid(d)
              const remaining = d.amount - totalPaid
              const isPartial = !d.isPaid && totalPaid > 0

              return (
                <TableRow key={d.id} className={d.isPaid ? 'opacity-50 hover:bg-gray-50' : 'hover:bg-gray-50'}>
                  <TableCell className="text-sm text-gray-600 whitespace-nowrap">
                    {new Date(d.createdAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </TableCell>
                  <TableCell className="text-sm font-medium text-gray-900">{d.debtorName}</TableCell>
                  <TableCell className="text-sm text-gray-600 font-mono">{d.debtorPhone}</TableCell>
                  <TableCell className="text-sm font-semibold text-gray-900 text-right">
                    <div>{fmt(d.amount)}</div>
                    {isPartial && (
                      <div className="text-xs font-normal text-amber-600">
                        оплачено {fmt(totalPaid)}, остаток {fmt(remaining)}
                      </div>
                    )}
                    {d.isPaid && totalPaid > 0 && (
                      <div className="text-xs font-normal text-emerald-600">
                        оплачено {fmt(totalPaid)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {d.isPaid ? (
                      <Badge variant="secondary" className="bg-emerald-50 text-emerald-700 border-0">
                        Оплачено
                      </Badge>
                    ) : isPartial ? (
                      <Badge variant="secondary" className="bg-amber-50 text-amber-700 border-0">
                        Частично
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="bg-red-50 text-red-600 border-0">
                        Не оплачено
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {!d.isPaid && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openModal(d)}
                        className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                      >
                        Внести оплату
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <Dialog open={modalDebt !== null} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Внести оплату</DialogTitle>
          </DialogHeader>
          {modalDebt && (
            <div className="space-y-4 py-2">
              <div className="text-sm text-gray-600">
                <span className="font-medium">{modalDebt.debtorName}</span>
                {' — '}остаток: <span className="font-semibold text-gray-900">{fmt(getRemaining(modalDebt))}</span>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="pay-amount" className="text-sm font-medium text-gray-700">Сумма</label>
                <Input
                  id="pay-amount"
                  type="number"
                  min={1}
                  max={getRemaining(modalDebt)}
                  placeholder={`макс. ${getRemaining(modalDebt)}`}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Способ оплаты</label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={payMethod === 'CASH' ? 'default' : 'outline'}
                    onClick={() => setPayMethod('CASH')}
                    className="flex-1"
                  >
                    Наличные
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={payMethod === 'TRANSFER' ? 'default' : 'outline'}
                    onClick={() => setPayMethod('TRANSFER')}
                    className="flex-1"
                  >
                    Перевод
                  </Button>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={closeModal} disabled={submitting}>
              Отмена
            </Button>
            <Button onClick={submitPayment} disabled={submitting}>
              {submitting ? '...' : 'Сохранить'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
