'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Separator } from '@/components/ui/separator'
import type { ProductWithStock } from '@/types'
import { CartPanel } from './CartPanel'
import { ProductList } from './ProductList'

export function SellDashboard() {
  const queryClient = useQueryClient()

  const { data: products = [], isLoading } = useQuery<ProductWithStock[]>({
    queryKey: ['products'],
    queryFn: () => fetch('/api/products').then((r) => r.json()),
  })

  function onSaleComplete() {
    queryClient.invalidateQueries({ queryKey: ['products'] })
    queryClient.invalidateQueries({ queryKey: ['reports'] })
    queryClient.invalidateQueries({ queryKey: ['sales'] })
  }

  return (
    <div className="flex flex-col h-full">
      <div className="shrink-0 overflow-hidden" style={{ height: '50vh' }}>
        <CartPanel onSaleComplete={onSaleComplete} />
      </div>
      <Separator />
      <div className="flex-1 overflow-y-auto min-h-0">
        {isLoading ? (
          <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">
            Загрузка товаров...
          </div>
        ) : (
          <ProductList products={products} />
        )}
      </div>
    </div>
  )
}
