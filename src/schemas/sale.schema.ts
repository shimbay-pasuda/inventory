import { z } from 'zod'

export const createSaleSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1),
      })
    )
    .min(1),
  paymentMethod: z.enum(['CASH', 'TRANSFER']),
  idempotencyKey: z.string().uuid(),
})

export type CreateSaleDto = z.infer<typeof createSaleSchema>
