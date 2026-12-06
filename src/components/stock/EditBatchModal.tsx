'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'

type Batch = {
  id: string
  quantity: number
  remainingQuantity: number
  purchasePrice: number
  product: { name: string; sellingPrice: number }
}

type Props = {
  batch: Batch | null
  onClose: () => void
  onSaved: () => void
}

export function EditBatchModal({ batch, onClose, onSaved }: Props) {
  const [qty, setQty] = useState('')
  const [purchasePrice, setPurchasePrice] = useState('')
  const [sellingPrice, setSellingPrice] = useState('')
  const [saving, setSaving] = useState(false)

  // Populate fields when batch changes
  if (batch && qty === '' && purchasePrice === '' && sellingPrice === '') {
    setQty(String(batch.quantity))
    setPurchasePrice(String(batch.purchasePrice))
    setSellingPrice(String(batch.product.sellingPrice))
  }

  function handleClose() {
    setQty('')
    setPurchasePrice('')
    setSellingPrice('')
    onClose()
  }

  async function handleSave() {
    if (!batch) return
    const qtyNum = parseInt(qty, 10)
    const purchaseNum = parseInt(purchasePrice, 10)
    const sellingNum = parseInt(sellingPrice, 10)

    if (isNaN(qtyNum) || qtyNum < 1 || isNaN(purchaseNum) || purchaseNum < 1 || isNaN(sellingNum) || sellingNum < 1) {
      toast.error('Заполните все поля корректно')
      return
    }

    setSaving(true)
    try {
      const res = await fetch(`/api/stock/${batch.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity: qtyNum, purchasePrice: purchaseNum, sellingPrice: sellingNum }),
      })
      if (!res.ok) {
        const err = await res.json()
        toast.error(err?.error ?? 'Ошибка сохранения')
        return
      }
      toast.success('Сохранено')
      onSaved()
      handleClose()
    } finally {
      setSaving(false)
    }
  }

  const sold = batch ? batch.quantity - batch.remainingQuantity : 0

  return (
    <Dialog open={!!batch} onOpenChange={(open) => { if (!open) handleClose() }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Редактировать: {batch?.product.name}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3 mt-2">
          {sold > 0 && (
            <p className="text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
              Уже продано {sold} шт. — новое кол-во должно быть ≥ {sold}
            </p>
          )}

          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Количество</label>
            <Input type="number" min={sold || 1} value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Цена закупки</label>
            <Input type="number" min={1} value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Цена продажи</label>
            <Input type="number" min={1} value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} />
          </div>

          <div className="flex gap-2 justify-end pt-1">
            <Button variant="outline" onClick={handleClose} disabled={saving}>Отмена</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="size-4 animate-spin" />}
              Сохранить
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
