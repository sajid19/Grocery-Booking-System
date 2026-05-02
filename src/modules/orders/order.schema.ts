import { z } from 'zod';

export const orderLineSchema = z.object({
  itemId: z.string().uuid('itemId must be a valid uuid'),
  quantity: z
    .number({ invalid_type_error: 'quantity must be a number' })
    .int('quantity must be an integer')
    .positive('quantity must be greater than 0')
    .max(10_000, 'quantity exceeds per-line limit'),
});

export const createOrderSchema = z.object({
  items: z
    .array(orderLineSchema)
    .min(1, 'order must contain at least one item')
    .max(100, 'order exceeds maximum line count'),
});

export const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export const orderIdParamSchema = z.object({
  id: z.string().uuid('Invalid order id'),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type OrderLine = z.infer<typeof orderLineSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
