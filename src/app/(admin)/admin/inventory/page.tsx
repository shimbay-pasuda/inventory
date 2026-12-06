'use client'

import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Search } from 'lucide-react'
import type { ProductWithStock } from '@/types'

function fmt(n: number) {
  return n.toLocaleString('ru-RU') + ' сум'
}

type SortKey = 'name' | 'stock' | 'price'

export default function InventoryPage() {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortKey>('stock')

  const { data: products = [], isLoading } = useQuery<ProductWithStock[]>({
    queryKey: ['products'],
    queryFn: () => fetch('/api/products').then((r) => r.json()),
  })

  const filtered = products
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sort === 'stock') return a.stock - b.stock
      if (sort === 'price') return b.sellingPrice - a.sellingPrice
      return a.name.localeCompare(b.name, 'ru')
    })

  const inStock = products.filter((p) => p.stock > 0).length
  const lowStock = products.filter((p) => p.stock > 0 && p.stock <= 5).length
  const outOfStock = products.filter((p) => p.stock === 0).length

  function SortHead({ label, value }: { label: string; value: SortKey }) {
    return (
      <TableHead
        className="text-xs font-semibold text-gray-500 uppercase tracking-wide cursor-pointer select-none hover:text-gray-800"
        onClick={() => setSort(value)}
      >
        {label}{sort === value ? ' ↑' : ''}
      </TableHead>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Склад</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {isLoading ? '...' : `${products.length} товаров`}
        </p>
      </div>

      {/* Summary chips */}
      {!isLoading && (
        <div className="flex gap-3 flex-wrap">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 rounded-lg border border-emerald-200">
            <span className="text-xs font-medium text-emerald-700">В наличии</span>
            <span className="text-sm font-bold text-emerald-700">{inStock}</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 rounded-lg border border-amber-200">
            <span className="text-xs font-medium text-amber-700">Заканчивается (≤5)</span>
            <span className="text-sm font-bold text-amber-700">{lowStock}</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-red-50 rounded-lg border border-red-200">
            <span className="text-xs font-medium text-red-600">Нет в наличии</span>
            <span className="text-sm font-bold text-red-600">{outOfStock}</span>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400 pointer-events-none" />
        <Input
          placeholder="Поиск товара..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="bg-white rounded-xl ring-1 ring-foreground/10 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <SortHead label="Товар" value="name" />
              <SortHead label="Остаток" value="stock" />
              <SortHead label="Цена продажи" value="price" />
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Статус</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-sm text-gray-400 py-10">Загрузка...</TableCell>
              </TableRow>
            )}
            {!isLoading && filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-sm text-gray-400 py-10">Товары не найдены</TableCell>
              </TableRow>
            )}
            {filtered.map((p) => (
              <TableRow key={p.id} className="hover:bg-gray-50">
                <TableCell className="text-sm font-medium text-gray-900">{p.name}</TableCell>
                <TableCell className="text-sm font-semibold tabular-nums">
                  <span className={
                    p.stock === 0 ? 'text-red-500' :
                    p.stock <= 5 ? 'text-amber-500' : 'text-gray-900'
                  }>
                    {p.stock} шт.
                  </span>
                </TableCell>
                <TableCell className="text-sm text-gray-700">{fmt(p.sellingPrice)}</TableCell>
                <TableCell>
                  {p.stock === 0 ? (
                    <Badge variant="secondary" className="bg-red-50 text-red-600 border-0 text-xs">Нет</Badge>
                  ) : p.stock <= 5 ? (
                    <Badge variant="secondary" className="bg-amber-50 text-amber-700 border-0 text-xs">Мало</Badge>
                  ) : (
                    <Badge variant="secondary" className="bg-emerald-50 text-emerald-700 border-0 text-xs">Есть</Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
