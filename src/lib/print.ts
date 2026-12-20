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
// Receipt formatting — HTML for standard laser/inkjet printers
// ---------------------------------------------------------------------------
import {
  RECEIPT_STORE_NAME,
  RECEIPT_TAGLINE,
  RECEIPT_PHONE,
  RECEIPT_ADDRESS,
} from '@/config/constants'

function fmt(n: number | string): string {
  const num = typeof n === 'string' ? parseFloat(n) : n
  return num.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

function formatDate(d: string | Date): string {
  const date = typeof d === 'string' ? new Date(d) : d
  const dd = date.getDate().toString().padStart(2, '0')
  const mm = (date.getMonth() + 1).toString().padStart(2, '0')
  const yyyy = date.getFullYear()
  const hh = date.getHours().toString().padStart(2, '0')
  const min = date.getMinutes().toString().padStart(2, '0')
  return `${dd}.${mm}.${yyyy}  ${hh}:${min}`
}

function paymentLabel(method: string): string {
  if (method === 'CASH') return 'Наличные'
  if (method === 'TRANSFER') return 'Перевод'
  if (method === 'DEBT') return 'В долг'
  return method
}

// ---------------------------------------------------------------------------
// ESC/POS for 58mm thermal printer (32 chars wide)
// ---------------------------------------------------------------------------
const ESC = '\x1B'
const GS = '\x1D'
const LF = '\n'
const W = 32

function div(c: string) { return c.repeat(W) + LF }
function center(t: string) {
  const pad = Math.max(0, Math.floor((W - t.length) / 2))
  return ' '.repeat(pad) + t + LF
}

function buildReceiptEscPos(sale: SaleData): string {
  let r = ESC + '@'  // init
  r += div('=')
  r += center(RECEIPT_STORE_NAME.toUpperCase())
  if (RECEIPT_TAGLINE) r += center(RECEIPT_TAGLINE)
  if (RECEIPT_PHONE) r += center(RECEIPT_PHONE)
  r += div('=')
  r += `Дата: ${formatDate(sale.createdAt)}` + LF
  r += div('-')
  for (const item of sale.items) {
    const price = typeof item.sellingPriceAtSale === 'string'
      ? parseFloat(item.sellingPriceAtSale) : item.sellingPriceAtSale
    const name = item.product.name.slice(0, 20)
    const qty = `x${item.quantity}`
    const total = `${fmt(price * item.quantity)}`
    r += name + LF
    r += ' '.repeat(W - qty.length - total.length) + qty + total + LF
  }
  r += div('-')
  const totalStr = `${fmt(sale.totalAmount)} sum`
  r += 'ИТОГО:' + ' '.repeat(W - 6 - totalStr.length) + totalStr + LF
  r += div('=')
  r += center(paymentLabel(sale.paymentMethod)) + LF
  r += div('=')
  r += LF + LF + LF
  r += GS + 'V\x41\x00'  // cut
  return r
}

function buildReceiptHtml(sale: SaleData): string {
  const itemRows = sale.items.map((item) => {
    const price = typeof item.sellingPriceAtSale === 'string'
      ? parseFloat(item.sellingPriceAtSale)
      : item.sellingPriceAtSale
    return `
      <tr>
        <td>${item.product.name}</td>
        <td style="text-align:center">${item.quantity}</td>
        <td style="text-align:right">${fmt(price * item.quantity)}</td>
      </tr>`
  }).join('')

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  @page { size: A4; margin: 20mm; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, sans-serif; font-size: 14pt; width: 170mm; }
  .center { text-align: center; }
  .store-name { font-size: 20pt; font-weight: bold; }
  .sub { font-size: 12pt; margin-top: 2mm; }
  .divider { border-top: 1px dashed #000; margin: 5mm 0; }
  .divider-solid { border-top: 2px solid #000; margin: 5mm 0; }
  .date { font-size: 12pt; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 12pt; padding-bottom: 3mm; }
  th:nth-child(2) { text-align: center; }
  th:nth-child(3) { text-align: right; }
  td { padding: 2mm 0; vertical-align: top; font-size: 13pt; }
  td:nth-child(2) { text-align: center; }
  td:nth-child(3) { text-align: right; white-space: nowrap; }
  .total-row td { font-weight: bold; font-size: 16pt; padding-top: 3mm; }
  .payment { font-size: 14pt; margin-top: 3mm; }
</style>
</head>
<body>
  <div class="center">
    <div class="store-name">${RECEIPT_STORE_NAME}</div>
    ${RECEIPT_TAGLINE ? `<div class="sub">${RECEIPT_TAGLINE}</div>` : ''}
    ${RECEIPT_PHONE ? `<div class="sub">${RECEIPT_PHONE}</div>` : ''}
    ${RECEIPT_ADDRESS ? `<div class="sub">${RECEIPT_ADDRESS}</div>` : ''}
  </div>
  <div class="divider-solid"></div>
  <div class="date">Дата: ${formatDate(sale.createdAt)}</div>
  <div class="divider"></div>
  <table>
    <thead>
      <tr>
        <th>Товар</th>
        <th>Кол</th>
        <th>Сумма</th>
      </tr>
    </thead>
    <tbody>${itemRows}</tbody>
  </table>
  <div class="divider-solid"></div>
  <table>
    <tr class="total-row">
      <td>ИТОГО:</td>
      <td></td>
      <td style="text-align:right">${fmt(sale.totalAmount)} сум</td>
    </tr>
  </table>
  <div class="divider"></div>
  <div class="payment center">Оплата: ${paymentLabel(sale.paymentMethod)}</div>
</body>
</html>`
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function printReceipt(sale: SaleData): Promise<void> {
  const qz = getQZ()
  if (!qz?.websocket.isActive()) {
    throw new Error('QZ Tray is not connected')
  }

  const config = qz.configs.create('XP-58IIT')

  await qz.print(config, [
    {
      type: 'raw',
      format: 'plain',
      data: buildReceiptEscPos(sale),
    },
  ])
}
