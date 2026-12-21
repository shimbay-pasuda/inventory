'use client'

import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { useCart } from '@/store/cart'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { getPrinterStatus, printReceipt, type SaleData } from '@/lib/print'

export function CartPanel({ onSaleComplete }: { onSaleComplete?: () => void }) {
  const { items, paymentMethod, updateQuantity, removeItem, setPaymentMethod, clear, total } =
    useCart()
  const [isPending, setIsPending] = useState(false)
  const [showPayModal, setShowPayModal] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [debtorName, setDebtorName] = useState('')
  const [debtorPhone, setDebtorPhone] = useState('+998')
  useEffect(() => setMounted(true), [])

  const handleSubmit = async () => {
    if (items.length === 0 || isPending) return
    setIsPending(true)

    try {
      if (paymentMethod === 'DEBT') {
        if (!debtorName.trim()) { toast.error('Введите имя должника'); setIsPending(false); return }
        if (!/^\+998\d{9}$/.test(debtorPhone)) { toast.error('Номер: +998XXXXXXXXX'); setIsPending(false); return }
      }

      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          paymentMethod,
          idempotencyKey: crypto.randomUUID(),
          ...(paymentMethod === 'DEBT' && { debtorName: debtorName.trim(), debtorPhone }),
        }),
      })

      const responseData = (await res.json()) as SaleData & { error?: string }

      if (!res.ok) {
        throw new Error(responseData.error ?? 'Ошибка при оформлении продажи')
      }

      const sale = responseData

      clear()
      setDebtorName('')
      setDebtorPhone('+998')
      setShowPayModal(false)
      toast.success('Продажа оформлена ✓')
      onSaleComplete?.()

      // Attempt to print the receipt — never blocks or fails the sale.
      void (async () => {
        try {
          if (getPrinterStatus() !== 'connected') {
            throw new Error('Принтер не подключён — нажмите «Подключить» в шапке')
          }
          await printReceipt(sale)
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err)
          toast.warning(`Чек не напечатан: ${msg}`, { duration: 8000 })
        }
      })()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Произошла ошибка')
    } finally {
      setIsPending(false)
    }
  }

  return (
    <>
      <div className="h-full flex flex-col p-4 gap-3">
        {/* Cart items */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {!mounted || items.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <p className="text-sm text-muted-foreground">
                Корзина пуста — добавьте товары снизу
              </p>
            </div>
          ) : (
            <div className="space-y-0.5">
              {items.map((item) => (
                <div
                  key={item.productId}
                  className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/50 transition-colors"
                >
                  <span className="flex-1 text-sm font-medium truncate">{item.name}</span>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => {
                        if (item.quantity === 1) removeItem(item.productId)
                        else updateQuantity(item.productId, item.quantity - 1)
                      }}
                      className="size-6 rounded-md border flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors select-none"
                    >
                      −
                    </button>
                    <span className="w-7 text-center text-sm tabular-nums select-none">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                      disabled={item.quantity >= item.maxStock}
                      className="size-6 rounded-md border flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors select-none disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      +
                    </button>
                  </div>

                  <span className="w-32 text-right text-sm font-semibold tabular-nums shrink-0">
                    {(item.sellingPrice * item.quantity).toLocaleString('ru-RU')} сум
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <Separator />

        {/* Total + sell button */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="flex-1">
            <p className="text-xs text-muted-foreground">Итого</p>
            <p className="text-xl font-bold tabular-nums" suppressHydrationWarning>
              {mounted ? total().toLocaleString('ru-RU') : '0'} сум
            </p>
          </div>
          <Button
            onClick={() => setShowPayModal(true)}
            disabled={!mounted || items.length === 0}
            className="h-10 px-6"
          >
            Продать
          </Button>
        </div>
      </div>

      {/* Payment modal */}
      <Dialog open={showPayModal} onOpenChange={setShowPayModal}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Способ оплаты</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Order summary */}
            <div className="rounded-lg bg-muted/50 p-3 space-y-1.5 max-h-40 overflow-y-auto text-sm">
              {items.map((item) => (
                <div key={item.productId} className="flex justify-between gap-2">
                  <span className="text-muted-foreground truncate">
                    {item.name} × {item.quantity}
                  </span>
                  <span className="font-medium tabular-nums shrink-0">
                    {(item.sellingPrice * item.quantity).toLocaleString('ru-RU')}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-between text-base font-bold">
              <span>Итого</span>
              <span className="tabular-nums" suppressHydrationWarning>
                {mounted ? total().toLocaleString('ru-RU') : '0'} сум
              </span>
            </div>

            {/* Payment method */}
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => setPaymentMethod('CASH')}
                className={cn(
                  'h-14 rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 text-sm font-medium transition-colors',
                  paymentMethod === 'CASH'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-border hover:border-blue-300'
                )}
              >
                <span className="text-xl">💵</span>
                <span>Наличные</span>
              </button>
              <button
                onClick={() => setPaymentMethod('TRANSFER')}
                className={cn(
                  'h-14 rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 text-sm font-medium transition-colors',
                  paymentMethod === 'TRANSFER'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-border hover:border-blue-300'
                )}
              >
                <span className="text-xl">💳</span>
                <span>Перевод</span>
              </button>
              <button
                onClick={() => setPaymentMethod('DEBT')}
                className={cn(
                  'h-14 rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 text-sm font-medium transition-colors',
                  paymentMethod === 'DEBT'
                    ? 'border-red-500 bg-red-50 text-red-700'
                    : 'border-border hover:border-red-300'
                )}
              >
                <span className="text-xl">📋</span>
                <span>В долг</span>
              </button>
            </div>

            {/* Debtor form */}
            {paymentMethod === 'DEBT' && (
              <div className="space-y-2 p-3 bg-red-50 rounded-xl border border-red-100">
                <div>
                  <label className="text-xs font-medium text-red-700 block mb-1">Имя</label>
                  <input
                    type="text"
                    value={debtorName}
                    onChange={(e) => setDebtorName(e.target.value)}
                    placeholder="Имя покупателя"
                    className="w-full h-9 px-3 text-sm rounded-lg border border-red-200 bg-white focus:outline-none focus:ring-2 focus:ring-red-300"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-red-700 block mb-1">Телефон</label>
                  <input
                    type="tel"
                    value={debtorPhone}
                    onChange={(e) => {
                      const v = e.target.value
                      if (v.startsWith('+998')) setDebtorPhone(v)
                      else if (v === '' || v === '+') setDebtorPhone('+998')
                    }}
                    placeholder="+998901234567"
                    className="w-full h-9 px-3 text-sm rounded-lg border border-red-200 bg-white focus:outline-none focus:ring-2 focus:ring-red-300 font-mono"
                  />
                </div>
              </div>
            )}

            <Button
              onClick={handleSubmit}
              disabled={isPending}
              className="w-full h-11 text-base"
            >
              {isPending ? 'Оформление...' : 'Подтвердить'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
