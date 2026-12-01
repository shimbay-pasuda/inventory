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
    <div className="flex flex-col h-full">
      <div className="px-4 pt-3 pb-2 border-b">
        <Input
          placeholder="Поиск товара..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-8 text-sm"
        />
      </div>

      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Товары не найдены
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-gray-50 border-b z-10">
              <tr>
                <th className="text-left px-4 py-2 font-medium text-muted-foreground text-xs uppercase tracking-wide">
                  Товар
                </th>
                <th className="text-right px-4 py-2 font-medium text-muted-foreground text-xs uppercase tracking-wide">
                  Цена
                </th>
                <th className="text-center px-4 py-2 font-medium text-muted-foreground text-xs uppercase tracking-wide">
                  Остаток
                </th>
                <th className="px-4 py-2 w-16" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((product) => {
                const qty = getCartQty(product.id)
                const isLowStock = product.stock <= 3

                return (
                  <tr
                    key={product.id}
                    className="hover:bg-blue-50/40 transition-colors duration-100"
                  >
                    <td className="px-4 py-2.5 font-medium text-gray-900">
                      {product.name}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-blue-600 font-semibold whitespace-nowrap">
                      {product.sellingPrice.toLocaleString('ru-RU')} сум
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span
                        className={cn(
                          'inline-flex h-5 items-center rounded-full px-2 text-xs font-medium',
                          isLowStock
                            ? 'bg-orange-100 text-orange-700'
                            : 'bg-gray-100 text-gray-600'
                        )}
                      >
                        {product.stock} шт
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <button
                        onClick={() =>
                          addItem({
                            productId: product.id,
                            name: product.name,
                            sellingPrice: product.sellingPrice,
                            maxStock: product.stock,
                          })
                        }
                        disabled={qty >= product.stock}
                        className={cn(
                          'size-7 inline-flex items-center justify-center rounded-lg text-sm font-semibold transition-colors duration-150 select-none',
                          qty >= product.stock
                            ? 'border border-gray-200 text-gray-300 cursor-not-allowed'
                            : qty > 0
                              ? 'bg-blue-600 text-white hover:bg-blue-700'
                              : 'border border-gray-300 text-gray-500 hover:border-blue-400 hover:text-blue-600'
                        )}
                      >
                        {qty >= product.stock ? '✓' : qty > 0 ? qty : '+'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
