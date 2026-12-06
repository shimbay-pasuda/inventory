import { SalesTable } from '@/components/admin/SalesTable'

export default function SalesPage() {
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Продажи</h1>
        <p className="text-sm text-gray-500 mt-0.5">История продаж</p>
      </div>
      <SalesTable />
    </div>
  )
}
