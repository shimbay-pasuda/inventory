// QZ Tray receipt printing for 80mm thermal printer
// Runs only in the browser — imported by client components only.
// Edit store info in src/config/constants.ts

// Public certificate — matches QZ_PRIVATE_KEY stored in Vercel env vars
const QZ_CERTIFICATE = `-----BEGIN CERTIFICATE-----
MIIDEzCCAfugAwIBAgIUKl2JytsEWKzNEc+zgT3CEoGVMKMwDQYJKoZIhvcNAQEL
BQAwGTEXMBUGA1UEAwwOc2hpbWJheS1wb3N1ZGEwHhcNMjYxMjIwMTUyNDQ3WhcN
MzYxMjE3MTUyNDQ3WjAZMRcwFQYDVQQDDA5zaGltYmF5LXBvc3VkYTCCASIwDQYJ
KoZIhvcNAQEBBQADggEPADCCAQoCggEBAM40GgZpA53Dokb/5hDzECayu0imu771
xuIHM1db071AJmpXkCh9/rqNBPTAOF2R2RdEquKy/7K4KB/hck1kPMvyR132rY9q
hJHX/PaBJZlT7S7aXCCU0SWJTGTZITuNgqm5Zq32djp9/+/xqvnCiVpiyTyLiqBH
DaFoYEZyJ+mZduiFVOsrAwkb3g+5kdnsjBs0U7PxcB+vH79Toq/lRx3bZbQFIE11
dA8TTjrKTE2fYfyQTgvzXSdAh0f7u9IfaKhbhoVxJmQe/mQA3z0MpNgp2jM/Ox94
0p18WnURMBYP59nu/n+anUWd2OhaUiI58qMSKRlcQDLisW9uFwN577UCAwEAAaNT
MFEwHQYDVR0OBBYEFM9AU8PRBcLwbrrklo0mIx6ShfpSMB8GA1UdIwQYMBaAFM9A
U8PRBcLwbrrklo0mIx6ShfpSMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQEL
BQADggEBAHiPUrq4PzfABfCC/iJ0zxVVBNKQ+NdQv+1/bM7rZGkNrOkRZ7Tl3tRB
mkRMAtMRvA1H85skyWCDPRY8AgvRRe5vAJYkVFKd7v86x5VfxEEMHFmCrZHRBOmr
XYZT70ROnAK7bskqHq5ICtu+QBecieX0NWAxAJX5QEzW66ohGMGMjC5NW+k7XW/c
TwetovOaNrLy+ocHqLXW8DuxPkNh+Bs2hc3p08IjA0CVtyHy84eI8AT4yhOuQsDr
4k/QCWfUPMmt3ZId0NNeBWqbBdYzeNSDhcO9jlsdgK99JdrIAPRJVXscd90N54Y4
MBtOpTL3IrxYUrlkWUaltvpNl2EWq6c=
-----END CERTIFICATE-----`

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    qz: QZTrayAPI
  }
}

// ---------------------------------------------------------------------------
// QZ Tray type surface (minimal — only what we use)
// ---------------------------------------------------------------------------
interface QZConfig {
  _brand?: 'QZConfig' // nominal brand, never used at runtime
}

interface QZPrintData {
  type: string
  format: string
  data: string
}

interface QZTrayAPI {
  websocket: {
    connect: (options?: Record<string, unknown>) => Promise<void>
    disconnect: () => Promise<void>
    isActive: () => boolean
  }
  security: {
    setCertificatePromise: (
      fn: (resolve: (cert: string) => void, reject: (err: unknown) => void) => void
    ) => void
    setSignaturePromise: (
      fn: (
        hash: string
      ) => (resolve: (sig: string) => void, reject: (err: unknown) => void) => void
    ) => void
  }
  printers: {
    getDefault: () => Promise<string>
  }
  configs: {
    create: (printer: string, options?: Record<string, unknown>) => QZConfig
  }
  print: (config: QZConfig, data: QZPrintData[]) => Promise<void>
}

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------
export type QZStatus = 'connected' | 'disconnected' | 'connecting'

export type SaleData = {
  id: string
  createdAt: string | Date
  paymentMethod: string
  totalAmount: number | string
  items: Array<{
    product: { name: string }
    quantity: number
    sellingPriceAtSale: number | string
  }>
}

// ---------------------------------------------------------------------------
// Module state
// ---------------------------------------------------------------------------
let _status: QZStatus = 'disconnected'
let _connectPromise: Promise<void> | null = null

function getQZ(): QZTrayAPI | null {
  if (typeof window === 'undefined') return null
  return window.qz ?? null
}

// ---------------------------------------------------------------------------
// Script loading
// ---------------------------------------------------------------------------
function loadQZScript(): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (getQZ()) {
      resolve()
      return
    }
    // If a script tag is already in the DOM, wait for it
    const existing = document.querySelector<HTMLScriptElement>('script[data-qz-tray]')
    if (existing) {
      if (getQZ()) { resolve(); return }
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('Failed to load QZ Tray script')))
      return
    }
    const script = document.createElement('script')
    script.src = 'https://cdn.jsdelivr.net/npm/qz-tray@2.2.4/qz-tray.js'
    script.setAttribute('data-qz-tray', 'true')
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load QZ Tray script'))
    document.head.appendChild(script)
  })
}

// ---------------------------------------------------------------------------
// Connection management
// ---------------------------------------------------------------------------
async function doConnect(): Promise<void> {
  try {
    await loadQZScript()

    const qz = getQZ()
    if (!qz) throw new Error('QZ Tray JS not available after script load')

    if (qz.websocket.isActive()) {
      _status = 'connected'
      return
    }

    // Fetch QZ Tray's own self-signed certificate so "Remember this decision" works.
    // Falls back to empty string if the endpoint is unreachable.
    // Provide our certificate so QZ Tray shows "Remember" as clickable.
    qz.security.setCertificatePromise((resolve) => resolve(QZ_CERTIFICATE))
    // Sign each request via server API — QZ Tray verifies signature against the cert.
    qz.security.setSignaturePromise((hash) => (resolve) => {
      fetch('/api/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hash }),
      })
        .then((r) => r.json())
        .then((d: { signature: string }) => resolve(d.signature))
        .catch(() => resolve(''))
    })
    // Use secure WebSocket on HTTPS (enables Remember), insecure on HTTP (local dev)
    const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:'
    await qz.websocket.connect({ usingSecure: isHttps })
    _status = 'connected'
  } catch (err) {
    _status = 'disconnected'
    throw err
  } finally {
    _connectPromise = null
  }
}

/**
 * Connect to QZ Tray WebSocket. Idempotent — returns immediately if already
 * connected or if a connection attempt is already in progress (returns the
 * same promise so callers share it).
 */
export async function connectQZ(): Promise<void> {
  // Reuse an in-flight connection attempt
  if (_connectPromise) return _connectPromise

  // Already connected — verify the socket is still alive
  const qz = getQZ()
  if (qz?.websocket.isActive()) {
    _status = 'connected'
    return
  }

  _status = 'connecting'
  _connectPromise = doConnect()
  return _connectPromise
}

/**
 * Returns the current QZ Tray connection status.
 * Cross-checks with the live WebSocket state so stale 'connected' values are
 * corrected automatically.
 */
export function getQZStatus(): QZStatus {
  const qz = getQZ()
  if (qz && _status === 'connected' && !qz.websocket.isActive()) {
    _status = 'disconnected'
  }
  return _status
}

// ---------------------------------------------------------------------------
// Receipt formatting — ESC/POS for 80 mm thermal printer (32-char width)
// ---------------------------------------------------------------------------
// Import store constants (safe in browser — no server-only imports)
import {
  RECEIPT_STORE_NAME,
  RECEIPT_TAGLINE,
  RECEIPT_PHONE,
  RECEIPT_ADDRESS,
} from '@/config/constants'
const ESC = '\x1B'
const GS = '\x1D'
const LF = '\n'
const LINE_WIDTH = 32

/** ESC/POS command bytes */
const CMD = {
  /** Initialize / reset printer */
  INIT: `${ESC}@`,
  /** Paper cut (partial) */
  CUT: `${GS}V\x41\x00`,
}

/** Format a number with comma thousands separator: 55000 → "55,000" */
function fmt(n: number | string): string {
  const num = typeof n === 'string' ? parseFloat(n) : n
  return num.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/** Repeat a character to fill the full line width */
function divider(char: string): string {
  return char.repeat(LINE_WIDTH) + LF
}

/** Center text within LINE_WIDTH using space padding */
function centerLine(text: string): string {
  if (text.length >= LINE_WIDTH) return text.slice(0, LINE_WIDTH) + LF
  const pad = Math.floor((LINE_WIDTH - text.length) / 2)
  return ' '.repeat(pad) + text + LF
}

/**
 * Render one item row:
 *   [name 16][qty 4][amount 12]  = 32 chars
 */
function itemRow(name: string, qty: number, amount: number | string): string {
  const nameTrunc = name.length > 15 ? name.slice(0, 15) : name
  const nameCol = nameTrunc.padEnd(16)
  const qtyCol = qty.toString().padStart(4)
  const amtCol = fmt(amount).padStart(12)
  return nameCol + qtyCol + amtCol + LF
}

/** Format date as "DD.MM.YYYY  HH:MM" */
function formatDate(d: string | Date): string {
  const date = typeof d === 'string' ? new Date(d) : d
  const dd = date.getDate().toString().padStart(2, '0')
  const mm = (date.getMonth() + 1).toString().padStart(2, '0')
  const yyyy = date.getFullYear()
  const hh = date.getHours().toString().padStart(2, '0')
  const min = date.getMinutes().toString().padStart(2, '0')
  return `${dd}.${mm}.${yyyy}  ${hh}:${min}`
}

/** Translate payment method code to Russian label */
function paymentLabel(method: string): string {
  if (method === 'CASH') return 'Наличные'
  if (method === 'TRANSFER') return 'Перевод'
  if (method === 'DEBT') return 'В долг'
  return method
}

/**
 * Build the full ESC/POS receipt string.
 *
 * Approximate output:
 * ================================
 *       SHIMBAY POSUDA
 * ================================
 * Дата: 06.12.2026  14:32
 * --------------------------------
 * Товар           Кол        Сумма
 * --------------------------------
 * Тарелка 25см      2       40,000
 * Кружка керам      1       15,000
 * --------------------------------
 * ИТОГО:                   55,000 сум
 * ================================
 * Оплата: Наличные
 * ================================
 */
function buildReceipt(sale: SaleData): string {
  let r = ''

  r += CMD.INIT
  r += divider('=')
  r += centerLine(RECEIPT_STORE_NAME.toUpperCase())
  if (RECEIPT_TAGLINE) r += centerLine(RECEIPT_TAGLINE)
  if (RECEIPT_PHONE) r += centerLine(RECEIPT_PHONE)
  if (RECEIPT_ADDRESS) r += centerLine(RECEIPT_ADDRESS)
  r += divider('=')
  r += `Дата: ${formatDate(sale.createdAt)}${LF}`
  r += divider('-')

  // Column header
  r += 'Товар'.padEnd(16) + 'Кол'.padStart(4) + 'Сумма'.padStart(12) + LF
  r += divider('-')

  for (const item of sale.items) {
    r += itemRow(
      item.product.name,
      item.quantity,
      typeof item.sellingPriceAtSale === 'string'
        ? parseFloat(item.sellingPriceAtSale) * item.quantity
        : item.sellingPriceAtSale * item.quantity
    )
  }

  r += divider('-')

  const totalLine = `ИТОГО:  ${fmt(sale.totalAmount)} сум`
  r += totalLine + LF
  r += divider('=')
  r += `Оплата: ${paymentLabel(sale.paymentMethod)}${LF}`
  r += divider('=')
  r += LF + LF + LF // Feed before cut
  r += CMD.CUT

  return r
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Format a sale as an ESC/POS receipt and send it to the default printer via
 * QZ Tray.  Throws if QZ Tray is not connected.
 */
export async function printReceipt(sale: SaleData): Promise<void> {
  const qz = getQZ()
  if (!qz?.websocket.isActive()) {
    throw new Error('QZ Tray is not connected')
  }

  const printer = await qz.printers.getDefault()
  const config = qz.configs.create(printer)
  const receipt = buildReceipt(sale)

  await qz.print(config, [
    {
      type: 'raw',
      format: 'plain',
      data: receipt,
    },
  ])
}
