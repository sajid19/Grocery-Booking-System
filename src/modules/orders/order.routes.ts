import { Router } from 'express';
import { Role } from '@prisma/client';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticate, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import {
  createOrderSchema,
  listOrdersQuerySchema,
  orderIdParamSchema,
} from './order.schema';
import * as orderController from './order.controller';

const router = Router();

router.use(authenticate);

router.post('/', validate(createOrderSchema), asyncHandler(orderController.create));

router.get('/', validate(listOrdersQuerySchema, 'query'), asyncHandler(orderController.listMine));

router.get(
  '/all',
  requireRole(Role.ADMIN),
  validate(listOrdersQuerySchema, 'query'),
  asyncHandler(orderController.listAll),
);

router.get(
  '/:id',
  validate(orderIdParamSchema, 'params'),
  asyncHandler(orderController.getOne),
);

export default router;
