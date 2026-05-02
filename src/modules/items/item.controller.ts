import { Request, Response } from 'express';
import { Role } from '@prisma/client';
import * as itemService from './item.service';
import type {
  AdjustStockInput,
  CreateItemInput,
  ListItemsQuery,
  UpdateItemInput,
} from './item.schema';

const isAdmin = (req: Request) => req.user?.role === Role.ADMIN;

export const create = async (req: Request, res: Response): Promise<void> => {
  const item = await itemService.createItem(req.body as CreateItemInput);
  res.status(201).json(item);
};

export const list = async (req: Request, res: Response): Promise<void> => {
  const result = await itemService.listItems(
    req.query as unknown as ListItemsQuery,
    isAdmin(req),
  );
  res.status(200).json(result);
};

export const getOne = async (req: Request, res: Response): Promise<void> => {
  const item = await itemService.getItemById(req.params.id, isAdmin(req));
  res.status(200).json(item);
};

export const update = async (req: Request, res: Response): Promise<void> => {
  const item = await itemService.updateItem(
    req.params.id,
    req.body as UpdateItemInput,
  );
  res.status(200).json(item);
};

export const remove = async (req: Request, res: Response): Promise<void> => {
  await itemService.softDeleteItem(req.params.id);
  res.status(204).send();
};

export const adjustStock = async (req: Request, res: Response): Promise<void> => {
  const item = await itemService.adjustStock(
    req.params.id,
    req.body as AdjustStockInput,
  );
  res.status(200).json(item);
};
