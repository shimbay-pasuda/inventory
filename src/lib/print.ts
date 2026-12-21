// WebUSB receipt printing for Xprinter XP-58IIT (58mm thermal, ESC/POS)
// Client-only — never import from server components or API routes.

import {
  RECEIPT_STORE_NAME,
  RECEIPT_TAGLINE,
  RECEIPT_ADDRESS,
} from '@/config/constants'

// XP-58IIT USB identifiers confirmed via Zadig (VID 0483, PID 070B)
const PRINTER_VID = 0x0483
const PRINTER_PID = 0x070b
const W = 32 // 58mm printer character width at standard font

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------
export type PrinterStatus = 'connected' | 'disconnected' | 'connecting'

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
let _device: USBDevice | null = null
let _status: PrinterStatus = 'disconnected'

export function getPrinterStatus(): PrinterStatus {
  return _status
}

// ---------------------------------------------------------------------------
// USB helpers
// ---------------------------------------------------------------------------
async function openDevice(device: USBDevice): Promise<void> {
  await device.open()
  if (device.configuration === null) await device.selectConfiguration(1)
  await device.claimInterface(0)
  _device = device
  _status = 'connected'
}

function listenForDisconnect() {
  if (typeof navigator === 'undefined' || !navigator.usb) return
  navigator.usb.addEventListener('disconnect', (e) => {
    if ((e as USBConnectionEvent).device === _device) {
      _device = null
      _status = 'disconnected'
    }
  })
}

// ---------------------------------------------------------------------------
// Public connection API
// ---------------------------------------------------------------------------

/**
 * Show browser USB device picker — MUST be called from a user click handler.
 * On first use the seller picks the XP-58IIT; Chrome remembers it after that.
 */
export async function connectPrinter(): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.usb) {
    throw new Error('WebUSB is not supported in this browser')
  }
  _status = 'connecting'
  try {
    const device = await navigator.usb.requestDevice({
      filters: [{ vendorId: PRINTER_VID, productId: PRINTER_PID }],
    })
    await openDevice(device)
    listenForDisconnect()
  } catch (err) {
    _status = 'disconnected'
    throw err
  }
}

/**
 * Silently reconnect to a previously permitted device on page load.
 * Does nothing if the printer was never connected before in this browser.
 */
export async function reconnectPrinter(): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.usb) return
  const devices = await navigator.usb.getDevices()
  const device = devices.find(
    (d) => d.vendorId === PRINTER_VID && d.productId === PRINTER_PID
  )
  if (!device) return
  _status = 'connecting'
  try {
    await openDevice(device)
    listenForDisconnect()
  } catch {
    _status = 'disconnected'
  }
}

// ---------------------------------------------------------------------------
// Receipt helpers
// ---------------------------------------------------------------------------
function fmt(n: number | string): string {
  const num = typeof n === 'string' ? parseFloat(n) : n
  return num.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

function formatDate(d: string | Date): string {
  const date = typeof d === 'string' ? new Date(d) : d
  const dd = String(date.getDate()).padStart(2, '0')
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const yyyy = date.getFullYear()
  const hh = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  return `${dd}.${mm}.${yyyy}  ${hh}:${min}`
}

function center(text: string): string {
  const pad = Math.max(0, Math.floor((W - text.length) / 2))
  return ' '.repeat(pad) + text
}

function row(label: string, value: string): string {
  const space = Math.max(1, W - label.length - value.length)
  return label + ' '.repeat(space) + value
}

// Right-align amount to a fixed 14-char value column so numbers stack vertically
function amtRow(label: string, n: number, prefix = ''): string {
  const numStr = `${prefix}${fmt(n)}`
  const val = `${numStr.padStart(12)} sum`
  const space = Math.max(1, W - label.length - val.length)
  return label + ' '.repeat(space) + val
}

function checkNumber(id: string): string {
  // Convert sale ID to a 6-digit numeric check number
  const hex = id.replace(/-/g, '')
  const num = parseInt(hex.slice(-8), 16) % 1000000
  return String(num).padStart(6, '0')
}

// ---------------------------------------------------------------------------
// Print
// ---------------------------------------------------------------------------
export async function printReceipt(sale: SaleData): Promise<void> {
  if (!_device || _status !== 'connected') {
    throw new Error('Принтер не подключён')
  }

  // Dynamic import keeps the encoder out of the SSR bundle
  const { default: ReceiptPrinterEncoder } = await import(
    '@point-of-sale/receipt-printer-encoder'
  )

  const encoder = new ReceiptPrinterEncoder({
    language: 'esc-pos',
    columns: W,
    codepageCandidates: ['cp866', 'windows1251'],
  })

  const total = typeof sale.totalAmount === 'string'
    ? parseFloat(sale.totalAmount)
    : sale.totalAmount

  const naqd    = sale.paymentMethod === 'CASH'     ? total : 0
  const karta   = sale.paymentMethod === 'TRANSFER' ? total : 0
  const qarz    = sale.paymentMethod === 'DEBT'     ? total : 0

  // ── Header ──────────────────────────────────────────────────────────────
  let enc = encoder
    .initialize()
    .codepage('auto')
    .align('center')
    .bold(true)
    .line(RECEIPT_STORE_NAME.toUpperCase())
    .bold(false)

  if (RECEIPT_TAGLINE) enc = enc.line(RECEIPT_TAGLINE)
  if (RECEIPT_ADDRESS) enc = enc.line(RECEIPT_ADDRESS)

  enc = enc
    .line('='.repeat(W))
    .align('left')
    .line(`Sana:    ${formatDate(sale.createdAt)}`)
    .line(`Chek №:  ${checkNumber(sale.id)}`)
    .line('-'.repeat(W))

  // ── Items ────────────────────────────────────────────────────────────────
  sale.items.forEach((item, i) => {
    const price =
      typeof item.sellingPriceAtSale === 'string'
        ? parseFloat(item.sellingPriceAtSale)
        : item.sellingPriceAtSale
    const qty       = item.quantity
    const lineTotal = fmt(price * qty)
    const detail    = `   ${qty} x ${fmt(price)} = ${lineTotal} sum`

    // blank line between items (not before the first)
    if (i > 0) enc = enc.line('')
    enc = enc
      .line(`${i + 1}. ${item.product.name.toUpperCase()}`)
      .line(detail)
  })

  // ── Totals ───────────────────────────────────────────────────────────────
  enc = enc
    .line('-'.repeat(W))
    .line(row(`Tovarlar soni:`, `${sale.items.length} ta`))
    .line('-'.repeat(W))
    .bold(true)
    .line(amtRow('JAMI:', total, '='))
    .bold(false)
    .line(amtRow('Naqd:', naqd))
    .line(amtRow('Bank karta:', karta))

  if (qarz > 0) {
    enc = enc.line(amtRow('Qarz:', qarz))
  }

  // ── Footer ───────────────────────────────────────────────────────────────
  enc = enc
    .line('='.repeat(W))
    .align('center')
    .line('')
    .line(center('SOTILGAN TOVAR ALMASHTIRILMAYDI'))
    .line(center('VA QAYTARIB OLINMAYDI'))
    .line('')
    .line(center('XARIDINGIZ UCHUN RAXMAT!!!'))
    .line('')
    .line('='.repeat(W))
    .newline(4)
    .cut()

  const bytes = enc.encode()

  // Find the bulk OUT endpoint
  const iface = _device.configuration!.interfaces[0]
  const endpoint = iface.alternate.endpoints.find(
    (e) => e.direction === 'out' && e.type === 'bulk'
  )
  if (!endpoint) throw new Error('USB bulk OUT endpoint not found')

  await _device.transferOut(endpoint.endpointNumber, bytes)
}
