'use client'

import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'

type Props = {
  title: string
  value: string
  subtitle?: string
  trend?: 'up' | 'down' | 'neutral'
  accent?: 'green' | 'blue' | 'orange' | 'purple'
}

const accentMap = {
  green: 'text-emerald-600',
  blue: 'text-blue-600',
  orange: 'text-orange-500',
  purple: 'text-purple-600',
}

const trendIcon = {
  up: TrendingUp,
  down: TrendingDown,
  neutral: Minus,
}

const trendColor = {
  up: 'text-emerald-500',
  down: 'text-red-500',
  neutral: 'text-gray-400',
}

export function StatsCard({ title, value, subtitle, trend, accent = 'blue' }: Props) {
  const TrendIcon = trend ? trendIcon[trend] : null

  return (
    <Card className="bg-white shadow-none">
      <CardHeader className="pb-1">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{title}</p>
      </CardHeader>
      <CardContent className="pt-0">
        <p className={cn('text-2xl font-bold leading-tight', accentMap[accent])}>{value}</p>
        {(subtitle || TrendIcon) && (
          <div className="flex items-center gap-1.5 mt-1">
            {TrendIcon && (
              <TrendIcon className={cn('size-3.5', trend ? trendColor[trend] : '')} />
            )}
            {subtitle && (
              <span className="text-xs text-gray-400">{subtitle}</span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
