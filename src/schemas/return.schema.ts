import { z } from 'zod'

export const createReturnSchema = z.object({
  items: z
    .array(
      z.object({
        saleItemId: z.string().min(1),
        quantity: z.number().int().min(1),
      })
    )
    .min(1),
}).refine(
  ({ items }) => new Set(items.map((item) => item.saleItemId)).size === items.length,
  { message: 'Duplicate saleItemId in items', path: ['items'] }
)

export type CreateReturnDto = z.infer<typeof createReturnSchema>
