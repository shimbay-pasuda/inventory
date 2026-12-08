'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Wallet } from 'lucide-react'
import { DebtsContent } from './DebtsContent'

export function SellerDebtsDialog() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors border border-red-200"
      >
        <Wallet className="size-4" />
        Долги
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent style={{ width: '95vw', maxWidth: '56rem', maxHeight: '88vh' }} className="flex flex-col p-0 gap-0">
          <DialogHeader className="px-5 py-4 border-b shrink-0">
            <DialogTitle>Долги</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <DebtsContent />
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
