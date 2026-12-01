import { getSalesHistory } from '@/lib/cache'
import { SalesTable } from '@/components/admin/SalesTable'

export default async function SalesPage() {
  const sales = await getSalesHistory()

  const serialized = sales.map((s) => ({
    id: s.id,
    createdAt: new Date(s.createdAt).toISOString(),
    paymentMethod: s.paymentMethod as 'CASH' | 'TRANSFER',
    totalAmount: s.totalAmount,
    sellerEmail: s.seller.email,
    items: s.items.map((i) => ({
      id: i.id,
      productName: i.product.name,
      quantity: i.quantity,
      sellingPriceAtSale: i.sellingPriceAtSale,
    })),
  }))

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Продажи</h1>
        <p className="text-sm text-gray-500 mt-0.5">История продаж</p>
      </div>
      <SalesTable initial={serialized} />
    </div>
  )
}
