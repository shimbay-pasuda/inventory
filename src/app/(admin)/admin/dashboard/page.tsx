'use client'

import { useQuery } from '@tanstack/react-query'
import { StatsCard } from '@/components/admin/StatsCard'
import { CurrentDate } from '@/components/admin/CurrentDate'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { AlertTriangle, PackageX, Clock } from 'lucide-react'

type ReportsData = {
  summary: {
    turnover: number
    profit: number
    cashTotal: number
    transferTotal: number
    debtTotal: number
    salesCount: number
  }
  stockLevels: Array<{ id: string; name: string; stock: number }>
  deadStock: Array<{ id: string; name: string; stock: number; sellingPrice: number }>
}

function fmt(n: number) {
  return n.toLocaleString('ru-RU') + ' сум'
}

function todayRange() {
  const from = new Date()
  from.setHours(0, 0, 0, 0)
  const to = new Date()
  to.setHours(23, 59, 59, 999)
  return { from: from.toISOString(), to: to.toISOString() }
}

export default function DashboardPage() {
  const { from, to } = todayRange()
  const { data, isLoading } = useQuery<ReportsData>({
    queryKey: ['reports', from],
    queryFn: () =>
      fetch(`/api/reports?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`).then(
        (r) => r.json()
      ),
  })

  const { summary, stockLevels = [], deadStock = [] } = data ?? { summary: undefined, stockLevels: [], deadStock: [] }
  const lowStock = stockLevels.filter((p) => p.stock > 0 && p.stock <= 5)
  const zeroStock = stockLevels.filter((p) => p.stock === 0)

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Dashboard</h1>
        <CurrentDate />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatsCard
          title="Оборот сегодня"
          value={isLoading ? '...' : fmt(summary?.turnover ?? 0)}
          subtitle={summary ? `${summary.salesCount} продаж` : undefined}
          trend="neutral"
          accent="blue"
        />
        <StatsCard
          title="Прибыль сегодня"
          value={isLoading ? '...' : fmt(summary?.profit ?? 0)}
          subtitle={
            summary && summary.turnover > 0
              ? `${Math.round((summary.profit / summary.turnover) * 100)}% маржа`
              : undefined
          }
          trend={
            summary
              ? summary.profit > 0
                ? 'up'
                : summary.profit < 0
                  ? 'down'
                  : 'neutral'
              : 'neutral'
          }
          accent="green"
        />
        <StatsCard
          title="Наличные"
          value={isLoading ? '...' : fmt(summary?.cashTotal ?? 0)}
          accent="orange"
        />
        <StatsCard
          title="Перевод"
          value={isLoading ? '...' : fmt(summary?.transferTotal ?? 0)}
          accent="purple"
        />
        <StatsCard
          title="В долг сегодня"
          value={isLoading ? '...' : fmt(summary?.debtTotal ?? 0)}
          subtitle="выдано в долг"
          trend={(summary?.debtTotal ?? 0) > 0 ? 'down' : 'neutral'}
          accent="orange"
        />
      </div>

      <Separator />

      {isLoading && (
        <div className="animate-pulse space-y-3">
          <div className="h-20 bg-gray-100 rounded-xl" />
        </div>
      )}

      {!isLoading && lowStock.length > 0 && (
        <div className="bg-white rounded-xl ring-1 ring-foreground/10 p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="size-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-gray-900">
              Заканчивается ({lowStock.length})
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {lowStock.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 rounded-lg border border-amber-200"
              >
                <span className="text-sm text-gray-800">{p.name}</span>
                <Badge variant="secondary" className="text-xs bg-amber-100 text-amber-700 border-0">
                  {p.stock} шт.
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {!isLoading && zeroStock.length > 0 && (
        <div className="bg-white rounded-xl ring-1 ring-foreground/10 p-5">
          <div className="flex items-center gap-2 mb-4">
            <PackageX className="size-4 text-red-500" />
            <h2 className="text-sm font-semibold text-gray-900">
              Нет в наличии ({zeroStock.length})
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {zeroStock.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-2 px-3 py-1.5 bg-red-50 rounded-lg border border-red-200"
              >
                <span className="text-sm text-gray-800">{p.name}</span>
                <Badge variant="secondary" className="text-xs bg-red-100 text-red-600 border-0">
                  0 шт.
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {!isLoading && deadStock.length > 0 && (
        <div className="bg-white rounded-xl ring-1 ring-foreground/10 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="size-4 text-gray-400" />
            <h2 className="text-sm font-semibold text-gray-900">
              Залежалый товар — нет продаж 30+ дней ({deadStock.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left pb-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Товар</th>
                  <th className="text-right pb-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Остаток</th>
                  <th className="text-right pb-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Цена</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {deadStock.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 text-gray-800">{p.name}</td>
                    <td className="py-2 text-right text-gray-600">{p.stock} шт.</td>
                    <td className="py-2 text-right text-gray-600">{p.sellingPrice.toLocaleString('ru-RU')} сум</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!isLoading && lowStock.length === 0 && zeroStock.length === 0 && deadStock.length === 0 && (
        <div className="text-sm text-gray-400 text-center py-4">Все товары в наличии</div>
      )}
    </div>
  )
}
