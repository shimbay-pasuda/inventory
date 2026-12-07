'use client'

import { useState, useEffect } from 'react'
import { useSession, signOut } from 'next-auth/react'
import { LogOut, Wallet } from 'lucide-react'
import Link from 'next/link'
import { connectQZ, getQZStatus, type QZStatus } from '@/lib/print'

export function SellerHeader() {
  const { data: session } = useSession()
  const [printerStatus, setPrinterStatus] = useState<QZStatus>('disconnected')

  useEffect(() => {
    // Attempt to connect to QZ Tray on mount (silently — never blocks the page)
    connectQZ().catch(() => {})

    // Sync status immediately after the connect attempt settles
    setPrinterStatus(getQZStatus())

    // Poll the live WebSocket state every 3 seconds
    const interval = setInterval(() => {
      setPrinterStatus(getQZStatus())
    }, 3000)

    return () => clearInterval(interval)
  }, [])

  const dotColor: Record<QZStatus, string> = {
    connected: 'bg-green-500',
    disconnected: 'bg-gray-400',
    connecting: 'bg-yellow-400',
  }

  const statusLabel: Record<QZStatus, string> = {
    connected: 'Принтер подключён',
    disconnected: 'Принтер не подключён',
    connecting: 'Подключение…',
  }

  return (
    <div className="flex items-center gap-3">
      {/* QZ Tray printer status indicator */}
      <div
        className="flex items-center gap-1.5 cursor-default"
        title={statusLabel[printerStatus]}
      >
        <span
          className={`block size-2 rounded-full ${dotColor[printerStatus]}`}
          aria-label={statusLabel[printerStatus]}
        />
        <span className="text-xs text-muted-foreground hidden sm:inline">Принтер</span>
      </div>

      <Link
        href="/sell/debts"
        className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <Wallet className="size-4" />
        Долги
      </Link>

      <span className="text-sm text-muted-foreground">{session?.user?.email ?? ''}</span>
      <button
        onClick={() => signOut({ callbackUrl: '/login' })}
        className="text-sm text-muted-foreground hover:text-foreground transition-colors duration-150 flex items-center gap-1.5"
      >
        <LogOut className="size-4" />
        Выйти
      </button>
    </div>
  )
}
