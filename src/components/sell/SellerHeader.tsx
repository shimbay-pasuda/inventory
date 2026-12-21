'use client'

import { useState, useEffect } from 'react'
import { useSession, signOut } from 'next-auth/react'
import { LogOut } from 'lucide-react'
import {
  connectPrinter,
  reconnectPrinter,
  getPrinterStatus,
  type PrinterStatus,
} from '@/lib/print'
import { SellerDebtsDialog } from '@/components/debts/SellerDebtsDialog'

export function SellerHeader() {
  const { data: session } = useSession()
  const [printerStatus, setPrinterStatus] = useState<PrinterStatus>('disconnected')
  const [isConnecting, setIsConnecting] = useState(false)

  useEffect(() => {
    // Silent reconnect on mount — no dialog if device was previously permitted
    reconnectPrinter()
      .then(() => setPrinterStatus(getPrinterStatus()))
      .catch(() => {})

    // Poll live state every 3 seconds
    const interval = setInterval(() => {
      setPrinterStatus(getPrinterStatus())
    }, 3000)

    return () => clearInterval(interval)
  }, [])

  async function handleConnect() {
    setIsConnecting(true)
    try {
      await connectPrinter()
      setPrinterStatus(getPrinterStatus())
    } catch {
      setPrinterStatus('disconnected')
    } finally {
      setIsConnecting(false)
    }
  }

  const dotColor: Record<PrinterStatus, string> = {
    connected: 'bg-green-500',
    disconnected: 'bg-gray-400',
    connecting: 'bg-yellow-400',
  }

  const statusLabel: Record<PrinterStatus, string> = {
    connected: 'Принтер подключён',
    disconnected: 'Принтер не подключён',
    connecting: 'Подключение…',
  }

  return (
    <div className="flex items-center gap-3">
      {/* Printer status indicator */}
      <div className="flex items-center gap-1.5" title={statusLabel[printerStatus]}>
        <span
          className={`block size-2 rounded-full ${dotColor[printerStatus]}`}
          aria-label={statusLabel[printerStatus]}
        />
        <span className="text-xs text-muted-foreground hidden sm:inline">Принтер</span>
      </div>

      {/* Connect button — only shown when disconnected */}
      {printerStatus === 'disconnected' && (
        <button
          onClick={handleConnect}
          disabled={isConnecting}
          className="text-xs text-blue-600 hover:text-blue-800 transition-colors disabled:opacity-50"
        >
          {isConnecting ? 'Подключение…' : 'Подключить'}
        </button>
      )}

      <SellerDebtsDialog />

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
