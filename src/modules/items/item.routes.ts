import { Router } from 'express';
import { Role } from '@prisma/client';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticate, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import {
  adjustStockSchema,
  createItemSchema,
  itemIdParamSchema,
  listItemsQuerySchema,
  updateItemSchema,
} from './item.schema';
import * as itemController from './item.controller';

const router = Router();

router.use(authenticate);

router.get('/', validate(listItemsQuerySchema, 'query'), asyncHandler(itemController.list));

router.get(
  '/:id',
  validate(itemIdParamSchema, 'params'),
  asyncHandler(itemController.getOne),
);

router.post(
  '/',
  requireRole(Role.ADMIN),
  validate(createItemSchema),
  asyncHandler(itemController.create),
);

router.patch(
  '/:id',
  requireRole(Role.ADMIN),
  validate(itemIdParamSchema, 'params'),
  validate(updateItemSchema),
  asyncHandler(itemController.update),
);

router.delete(
  '/:id',
  requireRole(Role.ADMIN),
  validate(itemIdParamSchema, 'params'),
  asyncHandler(itemController.remove),
);

router.patch(
  '/:id/stock',
  requireRole(Role.ADMIN),
  validate(itemIdParamSchema, 'params'),
  validate(adjustStockSchema),
  asyncHandler(itemController.adjustStock),
);

export default router;
