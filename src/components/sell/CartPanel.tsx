'use client'

import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { useCart } from '@/store/cart'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

export function CartPanel() {
  const {
    items,
    paymentMethod,
    updateQuantity,
    removeItem,
    setPaymentMethod,
    clear,
    total,
  } = useCart()
  const [isPending, setIsPending] = useState(false)
  // Zustand persist hydrates from localStorage only on client — avoid SSR mismatch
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
      toast.success('Продажа оформлена ✓')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Произошла ошибка')
      setIsPending(false)
    }
  }

  return (
    <div className="h-full flex flex-col p-4 gap-3">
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
                className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/50 transition-colors duration-150"
              >
                <span className="flex-1 text-sm font-medium truncate">{item.name}</span>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => {
                      if (item.quantity === 1) removeItem(item.productId)
                      else updateQuantity(item.productId, item.quantity - 1)
                    }}
                    className="size-6 rounded-md border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-foreground transition-colors duration-150 leading-none select-none"
                    aria-label="Уменьшить количество"
                  >
                    −
                  </button>
                  <span className="w-7 text-center text-sm tabular-nums select-none">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                    className="size-6 rounded-md border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-foreground transition-colors duration-150 leading-none select-none"
                    aria-label="Увеличить количество"
                  >
                    +
                  </button>
                </div>

                <span className="w-28 text-right text-xs text-muted-foreground tabular-nums shrink-0">
                  {item.sellingPrice.toLocaleString('ru-RU')} сум
                </span>
                <span className="w-32 text-right text-sm font-semibold tabular-nums shrink-0">
                  {(item.sellingPrice * item.quantity).toLocaleString('ru-RU')} сум
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <Separator />

      <div className="flex items-center justify-between px-2 shrink-0">
        <span className="text-sm text-muted-foreground">Итого</span>
        <span className="text-lg font-bold tabular-nums" suppressHydrationWarning>
          {mounted ? total().toLocaleString('ru-RU') : '0'} сум
        </span>
      </div>

      <div className="flex gap-2 shrink-0">
        <button
          onClick={() => setPaymentMethod('CASH')}
          className={cn(
            'flex-1 h-10 rounded-full border text-sm font-medium transition-colors duration-150',
            paymentMethod === 'CASH'
              ? 'bg-blue-600 text-white border-blue-600'
              : 'border-border text-foreground hover:border-blue-400 hover:text-blue-600'
          )}
        >
          💵 Наличные
        </button>
        <button
          onClick={() => setPaymentMethod('TRANSFER')}
          className={cn(
            'flex-1 h-10 rounded-full border text-sm font-medium transition-colors duration-150',
            paymentMethod === 'TRANSFER'
              ? 'bg-blue-600 text-white border-blue-600'
              : 'border-border text-foreground hover:border-blue-400 hover:text-blue-600'
          )}
        >
          💳 Перевод
        </button>
      </div>

      <Button
        onClick={handleSubmit}
        disabled={items.length === 0 || isPending}
        className="w-full h-11 text-base shrink-0"
      >
        {isPending ? 'Оформление...' : 'Оплатить'}
      </Button>
    </div>
  )
}
