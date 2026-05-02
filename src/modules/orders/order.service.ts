import { Prisma } from '@prisma/client';
import { prisma } from '../../prisma/client';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../utils/errors';
import type {
  CreateOrderInput,
  ListOrdersQuery,
  OrderLine,
} from './order.schema';

const orderInclude = {
  items: {
    include: {
      item: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.OrderInclude;

/**
 * Collapse duplicate item lines so `[{a,1},{a,2}]` becomes `[{a,3}]`.
 * Submitting the same itemId twice is a client mistake we tolerate gracefully
 * rather than rejecting — but the merged quantity is what we validate against stock.
 */
const mergeLines = (lines: OrderLine[]): OrderLine[] => {
  const totals = new Map<string, number>();
  for (const line of lines) {
    totals.set(line.itemId, (totals.get(line.itemId) ?? 0) + line.quantity);
  }
  return Array.from(totals, ([itemId, quantity]) => ({ itemId, quantity }));
};

/**
 * Place an order atomically.
 *
 * Concurrency strategy:
 *  - Run inside an interactive transaction at SERIALIZABLE isolation. Postgres
 *    will detect read/write conflicts between concurrent bookings of the same
 *    item and abort one of them with a 40001 serialization failure.
 *  - For each line we use a *conditional* updateMany: decrement stock only where
 *    `id matches AND isActive AND stock >= quantity`. The number of rows updated
 *    tells us whether the decrement succeeded. count === 0 means the item is
 *    missing, inactive, or out of stock — we throw and the transaction rolls back.
 *  - Because the conditional update both checks and decrements in a single SQL
 *    statement, we never read a stock value and act on stale data.
 *
 * On a serialization failure we surface a 409 so the client can safely retry.
 */
export const createOrder = async (userId: string, input: CreateOrderInput) => {
  const lines = mergeLines(input.items);

  try {
    return await prisma.$transaction(
      async (tx) => {
        // Snapshot current price/active state inside the transaction so the total
        // and per-line unitPrice are stable for the lifetime of this booking.
        const items = await tx.item.findMany({
          where: { id: { in: lines.map((l) => l.itemId) } },
          select: { id: true, name: true, price: true, isActive: true, stock: true },
        });

        const itemById = new Map(items.map((i) => [i.id, i]));

        // Validate every requested item exists and is purchasable before issuing
        // any decrement, so an early failure rolls back nothing and produces a
        // clearer error than a generic conflict.
        for (const line of lines) {
          const item = itemById.get(line.itemId);
          if (!item) {
            throw new NotFoundError(`Item ${line.itemId} not found`);
          }
          if (!item.isActive) {
            throw new BadRequestError(`Item "${item.name}" is no longer available`);
          }
          if (item.stock < line.quantity) {
            throw new ConflictError(
              `Insufficient stock for "${item.name}" (requested ${line.quantity}, available ${item.stock})`,
            );
          }
        }

        // Atomically decrement stock for each line. The where clause re-checks
        // stock at write time so we are safe against a concurrent booking that
        // depleted stock between our findMany and this update.
        for (const line of lines) {
          const result = await tx.item.updateMany({
            where: {
              id: line.itemId,
              isActive: true,
              stock: { gte: line.quantity },
            },
            data: { stock: { decrement: line.quantity } },
          });

          if (result.count === 0) {
            const item = itemById.get(line.itemId)!;
            throw new ConflictError(
              `Insufficient stock for "${item.name}" (a concurrent order may have depleted it)`,
            );
          }
        }

        // Compute total from prices read in this transaction. Snapshotting unit
        // prices on order_items means a later admin price change does not mutate
        // historical orders.
        let total = new Prisma.Decimal(0);
        const orderItemsData = lines.map((line) => {
          const item = itemById.get(line.itemId)!;
          const lineTotal = item.price.mul(line.quantity);
          total = total.add(lineTotal);
          return {
            itemId: line.itemId,
            quantity: line.quantity,
            unitPrice: item.price,
          };
        });

        return tx.order.create({
          data: {
            userId,
            total,
            items: { create: orderItemsData },
          },
          include: orderInclude,
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  } catch (err) {
    // Postgres serialization failure under concurrent contention. The whole
    // transaction was rolled back; the client can safely retry.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2034'
    ) {
      throw new ConflictError(
        'Order could not be placed due to concurrent stock contention. Please retry.',
      );
    }
    throw err;
  }
};

export const listOrdersForUser = async (userId: string, query: ListOrdersQuery) => {
  const skip = (query.page - 1) * query.pageSize;

  const [data, total] = await Promise.all([
    prisma.order.findMany({
      where: { userId },
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.pageSize,
    }),
    prisma.order.count({ where: { userId } }),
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

export const listAllOrders = async (query: ListOrdersQuery) => {
  const skip = (query.page - 1) * query.pageSize;

  const [data, total] = await Promise.all([
    prisma.order.findMany({
      include: { ...orderInclude, user: { select: { id: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.pageSize,
    }),
    prisma.order.count(),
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

export const getOrderById = async (
  id: string,
  viewer: { id: string; isAdmin: boolean },
) => {
  const order = await prisma.order.findUnique({
    where: { id },
    include: orderInclude,
  });
  if (!order) throw new NotFoundError('Order not found');
  if (!viewer.isAdmin && order.userId !== viewer.id) {
    // Don't disclose existence of orders belonging to other users.
    throw new NotFoundError('Order not found');
  }
  return order;
};
