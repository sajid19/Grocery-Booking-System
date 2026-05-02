import { z } from 'zod';

const priceSchema = z
  .number({ invalid_type_error: 'price must be a number' })
  .positive('price must be greater than 0')
  .multipleOf(0.01, 'price supports up to 2 decimal places');

const stockSchema = z
  .number({ invalid_type_error: 'stock must be a number' })
  .int('stock must be an integer')
  .nonnegative('stock cannot be negative');

export const createItemSchema = z.object({
  name: z.string().trim().min(1, 'name is required').max(200),
  description: z.string().trim().max(1000).optional(),
  price: priceSchema,
  stock: stockSchema.default(0),
});

export const updateItemSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    price: priceSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

// Stock adjustments are intentionally a separate endpoint so they can be audited
// and reasoned about independently of name/price edits.
export const adjustStockSchema = z
  .object({
    delta: z.number().int().optional(),
    set: stockSchema.optional(),
  })
  .refine((data) => (data.delta === undefined) !== (data.set === undefined), {
    message: 'Provide exactly one of `delta` or `set`',
  });

export const listItemsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().min(1).max(200).optional(),
  includeInactive: z
    .union([z.literal('true'), z.literal('false'), z.boolean()])
    .transform((v) => v === true || v === 'true')
    .optional(),
  inStockOnly: z
    .union([z.literal('true'), z.literal('false'), z.boolean()])
    .transform((v) => v === true || v === 'true')
    .optional(),
});

export const itemIdParamSchema = z.object({
  id: z.string().uuid('Invalid item id'),
});

export type CreateItemInput = z.infer<typeof createItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;
export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
export type ListItemsQuery = z.infer<typeof listItemsQuerySchema>;
