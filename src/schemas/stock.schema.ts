import { z } from 'zod'

export const createStockBatchSchema = z.object({
  productId: z.string().min(1),
  purchasePrice: z.number().int().positive(),
  quantity: z.number().int().positive().min(1),
  sellingPrice: z.number().int().positive(),
  shipmentId: z.string().optional(),
})

export const updateStockBatchSchema = z.object({
  purchasePrice: z.number().int().positive().optional(),
  sellingPrice: z.number().int().positive().optional(),
  quantity: z.number().int().positive().optional(),
})

export type CreateStockBatchDto = z.infer<typeof createStockBatchSchema>
export type UpdateStockBatchDto = z.infer<typeof updateStockBatchSchema>
