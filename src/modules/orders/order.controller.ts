import { Request, Response } from 'express';
import { Role } from '@prisma/client';
import { UnauthorizedError } from '../../utils/errors';
import * as orderService from './order.service';
import type { CreateOrderInput, ListOrdersQuery } from './order.schema';

const requireUser = (req: Request) => {
  if (!req.user) throw new UnauthorizedError();
  return req.user;
};

export const create = async (req: Request, res: Response): Promise<void> => {
  const user = requireUser(req);
  const order = await orderService.createOrder(user.sub, req.body as CreateOrderInput);
  res.status(201).json(order);
};

export const listMine = async (req: Request, res: Response): Promise<void> => {
  const user = requireUser(req);
  const result = await orderService.listOrdersForUser(
    user.sub,
    req.query as unknown as ListOrdersQuery,
  );
  res.status(200).json(result);
};

export const listAll = async (req: Request, res: Response): Promise<void> => {
  const result = await orderService.listAllOrders(
    req.query as unknown as ListOrdersQuery,
  );
  res.status(200).json(result);
};

export const getOne = async (req: Request, res: Response): Promise<void> => {
  const user = requireUser(req);
  const order = await orderService.getOrderById(req.params.id, {
    id: user.sub,
    isAdmin: user.role === Role.ADMIN,
  });
  res.status(200).json(order);
};
