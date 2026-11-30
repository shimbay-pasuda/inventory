import { z } from 'zod'

export const createProductSchema = z.object({
  name: z.string().min(1).max(100).transform((v) => v.trim()),
  sellingPrice: z.number().int().positive(),
})

export const productQuerySchema = z.object({
  search: z.string().optional(),
})

export type CreateProductDto = z.infer<typeof createProductSchema>
export type ProductQueryDto = z.infer<typeof productQuerySchema>
