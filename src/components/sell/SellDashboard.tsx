'use client'

import { Separator } from '@/components/ui/separator'
import type { ProductWithStock } from '@/types'
import { CartPanel } from './CartPanel'
import { ProductList } from './ProductList'

interface SellDashboardProps {
  products: ProductWithStock[]
}

export function SellDashboard({ products }: SellDashboardProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="shrink-0 overflow-hidden" style={{ height: '50vh' }}>
        <CartPanel />
      </div>
      <Separator />
      <div className="flex-1 overflow-y-auto min-h-0">
        <ProductList products={products} />
      </div>
    </div>
  )
}
