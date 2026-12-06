import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CartItem } from '@/types'

type CartStore = {
  items: CartItem[]
  paymentMethod: 'CASH' | 'TRANSFER' | 'DEBT'
  addItem: (item: Omit<CartItem, 'quantity'>) => void
  removeItem: (productId: string) => void
  updateQuantity: (productId: string, quantity: number) => void
  setPaymentMethod: (method: 'CASH' | 'TRANSFER' | 'DEBT') => void
  clear: () => void
  total: () => number
}

export const useCart = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      paymentMethod: 'CASH',

      addItem: (item) =>
        set((state) => {
          const existing = state.items.find((i) => i.productId === item.productId)
          if (existing) {
            if (existing.quantity >= item.maxStock) return state
            return {
              items: state.items.map((i) =>
                i.productId === item.productId
                  ? { ...i, quantity: i.quantity + 1 }
                  : i
              ),
            }
          }
          return { items: [...state.items, { ...item, quantity: 1 }] }
        }),

      removeItem: (productId) =>
        set((state) => ({
          items: state.items.filter((i) => i.productId !== productId),
        })),

      updateQuantity: (productId, quantity) =>
        set((state) => ({
          items: state.items.map((i) =>
            i.productId === productId ? { ...i, quantity } : i
          ),
        })),

      setPaymentMethod: (method) => set({ paymentMethod: method }),

      clear: () => set({ items: [], paymentMethod: 'CASH' }),

      total: () =>
        get().items.reduce((sum, i) => sum + i.sellingPrice * i.quantity, 0),
    }),
    { name: 'shimbay-cart' }
  )
)
