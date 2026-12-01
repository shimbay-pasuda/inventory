'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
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

export function CartPanel() {
  const { items, paymentMethod, updateQuantity, removeItem, setPaymentMethod, clear, total } =
    useCart()
  const router = useRouter()
  const [isPending, setIsPending] = useState(false)
  const [showPayModal, setShowPayModal] = useState(false)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const handleSubmit = async () => {
    if (items.length === 0 || isPending) return
    setIsPending(true)

    try {
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          paymentMethod,
          idempotencyKey: crypto.randomUUID(),
        }),
      })

      if (!res.ok) {
        const data = (await res.json()) as { error?: string }
        throw new Error(data.error ?? 'Ошибка при оформлении продажи')
      }

      clear()
      setShowPayModal(false)
      toast.success('Продажа оформлена ✓')
      router.refresh() // reload server components to get fresh stock counts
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
            <div className="grid grid-cols-2 gap-2">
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
            </div>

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
