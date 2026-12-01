export type ProductWithStock = {
  id: string
  name: string
  sellingPrice: number
  stock: number
}

export type CartItem = {
  productId: string
  name: string
  sellingPrice: number
  quantity: number
  maxStock: number
}

export type SaleWithItems = {
  id: string
  createdAt: Date
  paymentMethod: 'CASH' | 'TRANSFER'
  totalAmount: number
  items: Array<{
    id: string
    productId: string
    productName: string
    quantity: number
    sellingPriceAtSale: number
    purchasePriceAtSale: number
  }>
}

export type ApiResponse<T> =
  | { data: T; error?: never }
  | { error: string; data?: never }
