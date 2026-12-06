import { z } from 'zod'

const uzbPhone = z
  .string()
  .regex(/^\+998\d{9}$/, 'Введите номер в формате +998XXXXXXXXX')

export const createSaleSchema = z
  .object({
    items: z
      .array(
        z.object({
          productId: z.string().min(1),
          quantity: z.number().int().min(1),
        })
      )
      .min(1)
      .max(100)
      .refine(
        (items) => new Set(items.map((i) => i.productId)).size === items.length,
        { message: 'Duplicate productId in items' }
      ),
    paymentMethod: z.enum(['CASH', 'TRANSFER', 'DEBT']),
    idempotencyKey: z.string().uuid(),
    debtorName: z.string().min(1).max(100).optional(),
    debtorPhone: uzbPhone.optional(),
  })
  .refine(
    (d) =>
      d.paymentMethod !== 'DEBT' || (!!d.debtorName && !!d.debtorPhone),
    { message: 'debtorName and debtorPhone are required for DEBT payment' }
  )

export type CreateSaleDto = z.infer<typeof createSaleSchema>
