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
})

export type CreateReturnDto = z.infer<typeof createReturnSchema>
