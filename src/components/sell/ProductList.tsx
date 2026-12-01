'use client'

import { useState } from 'react'
import { useCart } from '@/store/cart'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import type { ProductWithStock } from '@/types'

interface ProductListProps {
  products: ProductWithStock[]
}

export function ProductList({ products }: ProductListProps) {
  const [search, setSearch] = useState('')
  const { addItem, items } = useCart()

  const filtered = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  )

  const getCartQty = (productId: string) =>
    items.find((i) => i.productId === productId)?.quantity ?? 0

  return (
    <div className="p-4 space-y-3">
      <Input
        placeholder="Поиск товара..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm h-9"
      />

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Товары не найдены
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
          {filtered.map((product) => {
            const qty = getCartQty(product.id)
            const isLowStock = product.stock <= 3

            return (
              <div
                key={product.id}
                className="flex flex-col gap-2 rounded-xl border border-border bg-white p-3 hover:border-blue-300 hover:shadow-sm transition-all duration-150"
              >
                <span className="text-sm font-medium leading-tight line-clamp-2 min-h-[2.5rem]">
                  {product.name}
                </span>

                <span className="text-sm font-bold text-blue-600 tabular-nums">
                  {product.sellingPrice.toLocaleString('ru-RU')} сум
                </span>

                <div className="flex items-center justify-between gap-1 mt-auto">
                  <span
                    className={cn(
                      'inline-flex h-5 items-center rounded-full px-2 text-xs font-medium',
                      isLowStock
                        ? 'bg-orange-100 text-orange-700'
                        : 'bg-secondary text-secondary-foreground'
                    )}
                  >
                    {product.stock} шт
                  </span>

                  <button
                    onClick={() =>
                      addItem({
                        productId: product.id,
                        name: product.name,
                        sellingPrice: product.sellingPrice,
                      })
                    }
                    className={cn(
                      'size-7 flex items-center justify-center rounded-lg text-sm font-semibold transition-colors duration-150 select-none shrink-0',
                      qty > 0
                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                        : 'border border-border text-muted-foreground hover:border-blue-400 hover:text-blue-600'
                    )}
                    aria-label={`Добавить ${product.name} в корзину`}
                  >
                    {qty > 0 ? qty : '+'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
