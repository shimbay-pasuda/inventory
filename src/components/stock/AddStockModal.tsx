'use client'

import { useState, useRef, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { Plus, Search, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ProductWithStock } from '@/types'

type SelectedProduct =
  | { type: 'existing'; product: ProductWithStock }
  | { type: 'new'; name: string }

type Props = {
  onSuccess?: () => void
  /** If provided, opens modal immediately and adds to this existing shipment */
  initialShipmentId?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function AddStockModal({ onSuccess, initialShipmentId, open: controlledOpen, onOpenChange }: Props) {
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen
  const setOpen = (v: boolean) => {
    if (onOpenChange) onOpenChange(v)
    else setInternalOpen(v)
  }
  const [submitting, setSubmitting] = useState(false)
  const [currentShipmentId, setCurrentShipmentId] = useState<string | null>(initialShipmentId ?? null)
  const [addedCount, setAddedCount] = useState(0)

  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<ProductWithStock[]>([])
  const [searching, setSearching] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [selected, setSelected] = useState<SelectedProduct | null>(null)

  const [qty, setQty] = useState('')
  const [purchasePrice, setPurchasePrice] = useState('')
  const [sellingPrice, setSellingPrice] = useState('')

  const searchRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([])
      setDropdownOpen(false)
      return
    }
    setSearching(true)
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/products?search=${encodeURIComponent(searchQuery)}`)
        if (res.ok) {
          const data: ProductWithStock[] = await res.json()
          setSearchResults(data)
          setDropdownOpen(true)
        }
      } finally {
        setSearching(false)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        searchRef.current &&
        !searchRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  function selectExisting(product: ProductWithStock) {
    setSelected({ type: 'existing', product })
    setSearchQuery(product.name)
    setSellingPrice(String(product.sellingPrice))
    setDropdownOpen(false)
  }

  function selectNew() {
    setSelected({ type: 'new', name: searchQuery.trim() })
    setDropdownOpen(false)
  }

  function reset(fullReset = false) {
    setSearchQuery('')
    setSearchResults([])
    setDropdownOpen(false)
    setSelected(null)
    setQty('')
    setPurchasePrice('')
    setSellingPrice('')
    setSubmitting(false)
    if (fullReset) {
      setCurrentShipmentId(null)
      setAddedCount(0)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    const qtyNum = parseInt(qty, 10)
    const purchaseNum = parseInt(purchasePrice, 10)
    const sellingNum = parseInt(sellingPrice, 10)

    if (!selected || isNaN(qtyNum) || qtyNum < 1 || isNaN(purchaseNum) || purchaseNum <= 0 || isNaN(sellingNum) || sellingNum <= 0) {
      toast.error('Заполните все поля корректно')
      return
    }

    setSubmitting(true)
    try {
      let productId: string

      if (selected.type === 'new') {
        const res = await fetch('/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: selected.name, sellingPrice: sellingNum }),
        })
        if (!res.ok) {
          const err = await res.json()
          toast.error(err?.error ?? 'Ошибка создания товара')
          return
        }
        const created: { id: string } = await res.json()
        productId = created.id
      } else {
        productId = selected.product.id
      }

      const res = await fetch('/api/stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId, quantity: qtyNum, purchasePrice: purchaseNum, sellingPrice: sellingNum,
          ...(currentShipmentId && { shipmentId: currentShipmentId }),
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        toast.error(err?.error ?? 'Ошибка добавления прихода')
        return
      }

      const created = await res.json()
      if (created.shipmentId) setCurrentShipmentId(created.shipmentId)
      setAddedCount((n) => n + 1)

      toast.success('Товар добавлен — можно добавить ещё')
      reset()
      onSuccess?.()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(true) }}>
      {controlledOpen === undefined && (
        <DialogTrigger className={buttonVariants()}>
          <Plus className="size-4 mr-2" />
          Добавить приход
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-xl!">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Добавить приход
            {addedCount > 0 && (
              <span className="text-sm font-normal text-gray-500">
                — добавлено {addedCount} поз.
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
          <div className="relative">
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Товар</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400 pointer-events-none" />
              <Input
                ref={searchRef}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setSelected(null)
                }}
                onFocus={() => searchResults.length > 0 && setDropdownOpen(true)}
                placeholder="Поиск товара..."
                className="pl-9"
                autoComplete="off"
              />
              {searching && (
                <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-gray-400 animate-spin" />
              )}
            </div>

            {dropdownOpen && (
              <div
                ref={dropdownRef}
                className="absolute z-50 mt-1 w-full bg-white rounded-lg border border-gray-200 shadow-lg max-h-52 overflow-y-auto"
              >
                {searchResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectExisting(p)}
                    className="w-full text-left px-3 py-2 hover:bg-gray-50 text-sm flex items-center justify-between"
                  >
                    <span>{p.name}</span>
                    <span className="text-gray-400 text-xs">{p.stock} шт.</span>
                  </button>
                ))}
                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={selectNew}
                    className={cn(
                      'w-full text-left px-3 py-2 text-sm flex items-center gap-2 text-blue-600 hover:bg-blue-50',
                      searchResults.length > 0 && 'border-t border-gray-100'
                    )}
                  >
                    <Plus className="size-3.5" />
                    Создать «{searchQuery.trim()}»
                  </button>
                )}
              </div>
            )}

            {selected && (
              <p className="text-xs text-gray-500 mt-1">
                {selected.type === 'new'
                  ? `Будет создан новый товар: «${selected.name}»`
                  : `Выбран: ${selected.product.name}`}
              </p>
            )}
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Количество</label>
            <Input
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder="0"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1.5">Цена закупки</label>
              <Input
                type="number"
                min={1}
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                placeholder="0"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1.5">Цена продажи</label>
              <Input
                type="number"
                min={1}
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="0"
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => { setOpen(false); reset(true) }}
              disabled={submitting}
            >
              Отмена
            </Button>
            <Button type="submit" disabled={submitting || !selected}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Добавить
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
