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
        className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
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
