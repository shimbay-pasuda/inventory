'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { AddStockModal } from '@/components/stock/AddStockModal'
import { EditBatchModal } from '@/components/stock/EditBatchModal'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ChevronRight, Pencil, Plus } from 'lucide-react'

type Batch = {
  id: string
  receivedAt: string
  quantity: number
  remainingQuantity: number
  purchasePrice: number
  product: { id: string; name: string; sellingPrice: number }
}

type Shipment = {
  id: string
  createdAt: string
  note: string | null
  batches: Batch[]
}

type ShipmentsResponse = {
  shipments: Shipment[]
  legacyBatches: Batch[]
}

type Row = {
  key: string
  label: string        // e.g. "5 декабря 2026, 23:14"
  batches: Batch[]
  totalItems: number
  totalUnits: number
  totalCost: number
}

function fmt(n: number) {
  return n.toLocaleString('ru-RU') + ' сум'
}

function toRows(shipments: Shipment[], legacyBatches: Batch[]): Row[] {
  const rows: Row[] = shipments.map((s) => ({
    key: s.id,
    label: new Date(s.createdAt).toLocaleString('ru-RU', {
      day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    }),
    batches: s.batches,
    totalItems: s.batches.length,
    totalUnits: s.batches.reduce((sum, b) => sum + b.quantity, 0),
    totalCost: s.batches.reduce((sum, b) => sum + b.purchasePrice * b.quantity, 0),
  }))

  // Group legacy batches by calendar day
  const legacyMap = new Map<string, Batch[]>()
  for (const b of legacyBatches) {
    const day = new Date(b.receivedAt).toISOString().slice(0, 10)
    if (!legacyMap.has(day)) legacyMap.set(day, [])
    legacyMap.get(day)!.push(b)
  }
  for (const [day, batches] of Array.from(legacyMap.entries()).sort((a, b) => b[0].localeCompare(a[0]))) {
    rows.push({
      key: `legacy-${day}`,
      label: new Date(day).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }),
      batches,
      totalItems: batches.length,
      totalUnits: batches.reduce((sum, b) => sum + b.quantity, 0),
      totalCost: batches.reduce((sum, b) => sum + b.purchasePrice * b.quantity, 0),
    })
  }

  return rows
}

export default function StockPage() {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<Row | null>(null)
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null)
  const [addingToShipment, setAddingToShipment] = useState<string | null>(null)

  const { data, isLoading } = useQuery<ShipmentsResponse>({
    queryKey: ['stock'],
    queryFn: () => fetch('/api/shipments').then((r) => r.json()),
  })

  const rows = data ? toRows(data.shipments, data.legacyBatches) : []

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Приход товаров</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {isLoading ? '...' : `${rows.length} поставок`}
          </p>
        </div>
        <AddStockModal onSuccess={() => queryClient.invalidateQueries({ queryKey: ['stock'] })} />
      </div>

      <div className="bg-white rounded-xl ring-1 ring-foreground/10 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Поставка</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-center">Позиций</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-center">Единиц</TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-right">Сумма закупки</TableHead>
              <TableHead className="w-8" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-sm text-gray-400 py-10">Загрузка...</TableCell>
              </TableRow>
            )}
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-sm text-gray-400 py-10">Поставок нет</TableCell>
              </TableRow>
            )}
            {rows.map((row) => (
              <TableRow
                key={row.key}
                className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                onClick={() => setSelected(row)}
              >
                <TableCell className="text-sm font-medium text-gray-900">{row.label}</TableCell>
                <TableCell className="text-sm text-gray-700 text-center">
                  <Badge variant="secondary" className="bg-gray-100 text-gray-700 border-0">
                    {row.totalItems} поз.
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-gray-700 text-center">{row.totalUnits} шт.</TableCell>
                <TableCell className="text-sm font-semibold text-gray-900 text-right">{fmt(row.totalCost)}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-1 justify-end">
                    {!row.key.startsWith('legacy-') && (
                      <Button
                        variant="ghost" size="sm"
                        className="h-7 w-7 p-0 text-gray-400 hover:text-blue-600"
                        title="Добавить товары в эту поставку"
                        onClick={(e) => { e.stopPropagation(); setAddingToShipment(row.key) }}
                      >
                        <Plus className="size-4" />
                      </Button>
                    )}
                    <ChevronRight className="size-4 text-gray-300" />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Add to existing shipment */}
      {addingToShipment && (
        <AddStockModal
          initialShipmentId={addingToShipment}
          open={true}
          onOpenChange={(v) => { if (!v) setAddingToShipment(null) }}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ['stock'] })}
        />
      )}

      <EditBatchModal
        batch={editingBatch}
        onClose={() => setEditingBatch(null)}
        onSaved={() => {
          queryClient.invalidateQueries({ queryKey: ['stock'] })
          setEditingBatch(null)
          setSelected(null) // close detail so it reopens with fresh data
        }}
      />

      {/* Detail modal — wide */}
      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null) }}>
        <DialogContent
          style={{ width: '90vw', maxWidth: '56rem', maxHeight: '88vh' }}
          className="flex flex-col p-0 gap-0"
        >
          <DialogHeader className="px-6 py-4 border-b shrink-0">
            <DialogTitle className="text-base font-semibold">{selected?.label}</DialogTitle>
            {selected && (
              <div className="flex gap-6 mt-1 text-sm text-gray-500">
                <span>{selected.totalItems} позиций</span>
                <span>{selected.totalUnits} единиц</span>
                <span className="font-medium text-gray-700">{fmt(selected.totalCost)}</span>
              </div>
            )}
          </DialogHeader>

          <div className="overflow-y-auto flex-1 px-6 py-4">
            {selected && (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Товар</TableHead>
                    <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-right">Кол-во</TableHead>
                    <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-right">Цена закупки</TableHead>
                    <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide text-right">Цена продажи</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selected.batches.map((b) => (
                    <TableRow key={b.id} className="hover:bg-gray-50">
                      <TableCell className="text-sm font-medium text-gray-900">{b.product.name}</TableCell>
                      <TableCell className="text-sm text-gray-700 text-right">{b.quantity} шт.</TableCell>
                      <TableCell className="text-sm text-gray-700 text-right">{fmt(b.purchasePrice)}</TableCell>
                      <TableCell className="text-sm text-gray-700 text-right">{fmt(b.product.sellingPrice)}</TableCell>
                      <TableCell>
                        <Button
                          variant="ghost" size="sm"
                          onClick={(e) => { e.stopPropagation(); setEditingBatch(b) }}
                          className="text-gray-400 hover:text-gray-700 h-7 w-7 p-0"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
