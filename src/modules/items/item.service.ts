import { Prisma } from '@prisma/client';
import { prisma } from '../../prisma/client';
import { BadRequestError, NotFoundError } from '../../utils/errors';
import type {
  AdjustStockInput,
  CreateItemInput,
  ListItemsQuery,
  UpdateItemInput,
} from './item.schema';

export const createItem = (input: CreateItemInput) =>
  prisma.item.create({
    data: {
      name: input.name,
      description: input.description,
      price: new Prisma.Decimal(input.price),
      stock: input.stock,
    },
  });

export const listItems = async (query: ListItemsQuery, viewerIsAdmin: boolean) => {
  const where: Prisma.ItemWhereInput = {};

  // Non-admin viewers may only see active items, regardless of the query flag.
  if (!viewerIsAdmin || !query.includeInactive) {
    where.isActive = true;
  }

  if (query.inStockOnly) {
    where.stock = { gt: 0 };
  }

  if (query.search) {
    where.name = { contains: query.search, mode: 'insensitive' };
  }

  const skip = (query.page - 1) * query.pageSize;

  const [data, total] = await Promise.all([
    prisma.item.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.pageSize,
    }),
    prisma.item.count({ where }),
  ]);

  return {
    data,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
};

export const getItemById = async (id: string, viewerIsAdmin: boolean) => {
  const item = await prisma.item.findUnique({ where: { id } });
  if (!item) throw new NotFoundError('Item not found');
  if (!item.isActive && !viewerIsAdmin) throw new NotFoundError('Item not found');
  return item;
};

export const updateItem = async (id: string, input: UpdateItemInput) => {
  const data: Prisma.ItemUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.description !== undefined) data.description = input.description;
  if (input.price !== undefined) data.price = new Prisma.Decimal(input.price);
  if (input.isActive !== undefined) data.isActive = input.isActive;

  try {
    return await prisma.item.update({ where: { id }, data });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      throw new NotFoundError('Item not found');
    }
    throw err;
  }
};

// Soft delete preserves referential integrity for past orders. Admins can re-enable
// the item later via the update endpoint (`isActive: true`).
export const softDeleteItem = async (id: string) => {
  try {
    await prisma.item.update({
      where: { id },
      data: { isActive: false },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      throw new NotFoundError('Item not found');
    }
    throw err;
  }
};

export const adjustStock = async (id: string, input: AdjustStockInput) => {
  const item = await prisma.item.findUnique({ where: { id }, select: { id: true, stock: true } });
  if (!item) throw new NotFoundError('Item not found');

  let nextStock: number;
  if (input.set !== undefined) {
    nextStock = input.set;
  } else {
    nextStock = item.stock + (input.delta ?? 0);
    if (nextStock < 0) {
      throw new BadRequestError(
        `Stock adjustment would result in a negative value (current: ${item.stock}, delta: ${input.delta})`,
      );
    }
  }

  return prisma.item.update({
    where: { id },
    data: { stock: nextStock },
  });
};
