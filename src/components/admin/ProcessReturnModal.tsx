'use client'

import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { Loader2, Minus, Plus } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

type SaleItem = {
  id: string
  product: { name: string }
  quantity: number
  sellingPriceAtSale: number
}

type Sale = {
  id: string
  createdAt: string
  totalAmount: number
  items: SaleItem[]
}

type ReturnItem = { saleItemId: string; quantity: number }
type ReturnRecord = { items: ReturnItem[] }

type Props = {
  sale: Sale | null
  onClose: () => void
}

function fmt(n: number) {
  return n.toLocaleString('ru-RU') + ' сум'
}

export function ProcessReturnModal({ sale, onClose }: Props) {
  const queryClient = useQueryClient()
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [submitting, setSubmitting] = useState(false)

  // Fetch full sale with existing returns
  const { data: saleDetail } = useQuery({
    queryKey: ['sale-detail', sale?.id],
    queryFn: () => fetch(`/api/sales/${sale!.id}`).then((r) => r.json()),
    enabled: !!sale?.id,
  })

  // Compute already-returned per saleItemId
  const alreadyReturned: Record<string, number> = {}
  if (saleDetail?.returns) {
    for (const ret of saleDetail.returns as ReturnRecord[]) {
      for (const item of ret.items) {
        alreadyReturned[item.saleItemId] = (alreadyReturned[item.saleItemId] ?? 0) + item.quantity
      }
    }
  }

  useEffect(() => {
    if (sale) {
      const init: Record<string, number> = {}
      for (const item of sale.items) init[item.id] = 0
      setQuantities(init)
    }
  }, [sale?.id])

  function setQty(itemId: string, delta: number) {
    setQuantities((prev) => {
      const item = sale!.items.find((i) => i.id === itemId)!
      const maxReturnable = item.quantity - (alreadyReturned[itemId] ?? 0)
      const next = Math.max(0, Math.min(maxReturnable, (prev[itemId] ?? 0) + delta))
      return { ...prev, [itemId]: next }
    })
  }

  const itemsToReturn = sale?.items.filter((i) => (quantities[i.id] ?? 0) > 0) ?? []
  const returnTotal = itemsToReturn.reduce((s, i) => s + i.sellingPriceAtSale * (quantities[i.id] ?? 0), 0)

  async function handleSubmit() {
    if (!sale || itemsToReturn.length === 0) return
    setSubmitting(true)
    try {
      const res = await fetch(`/api/sales/${sale.id}/return`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: itemsToReturn.map((i) => ({ saleItemId: i.id, quantity: quantities[i.id] })),
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        toast.error(err?.error ?? 'Ошибка возврата')
        return
      }
      toast.success('Возврат оформлен')
      queryClient.invalidateQueries({ queryKey: ['returns'] })
      queryClient.invalidateQueries({ queryKey: ['sales'] })
      queryClient.invalidateQueries({ queryKey: ['products'] })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['sale-detail', sale.id] })
      onClose()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={!!sale} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Возврат по продаже</DialogTitle>
          {sale && (
            <p className="text-sm text-gray-500">
              {new Date(sale.createdAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              {' · '}итого {fmt(sale.totalAmount)}
            </p>
          )}
        </DialogHeader>

        {sale && (
          <div className="space-y-4 mt-1">
            <div className="space-y-2">
              {sale.items.map((item) => {
                const returned = alreadyReturned[item.id] ?? 0
                const maxReturnable = item.quantity - returned
                const isFullyReturned = maxReturnable === 0
                return (
                  <div key={item.id} className={`flex items-center gap-3 p-3 rounded-lg ${isFullyReturned ? 'bg-gray-50 opacity-50' : 'bg-gray-50'}`}>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900 truncate">{item.product.name}</div>
                      <div className="text-xs text-gray-500">
                        продано {item.quantity} шт.
                        {returned > 0 && <span className="text-amber-600"> · уже возвращено {returned}</span>}
                        {' · '}{fmt(item.sellingPriceAtSale)} / шт.
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => setQty(item.id, -1)}
                        disabled={isFullyReturned || (quantities[item.id] ?? 0) === 0}
                        className="size-7 rounded-md border flex items-center justify-center text-gray-500 hover:text-gray-900 disabled:opacity-30 disabled:cursor-not-allowed"
                      >
                        <Minus className="size-3" />
                      </button>
                      <span className="w-6 text-center text-sm font-medium tabular-nums">
                        {quantities[item.id] ?? 0}
                      </span>
                      <button
                        onClick={() => setQty(item.id, +1)}
                        disabled={isFullyReturned || (quantities[item.id] ?? 0) >= maxReturnable}
                        className="size-7 rounded-md border flex items-center justify-center text-gray-500 hover:text-gray-900 disabled:opacity-30 disabled:cursor-not-allowed"
                      >
                        <Plus className="size-3" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            {itemsToReturn.length > 0 && (
              <div className="flex items-center justify-between px-3 py-2 bg-red-50 rounded-lg border border-red-100">
                <span className="text-sm text-red-700">К возврату</span>
                <span className="text-sm font-semibold text-red-700">{fmt(returnTotal)}</span>
              </div>
            )}

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={onClose} disabled={submitting}>Отмена</Button>
              <Button
                onClick={handleSubmit}
                disabled={submitting || itemsToReturn.length === 0}
                variant="destructive"
              >
                {submitting && <Loader2 className="size-4 animate-spin" />}
                Оформить возврат
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
