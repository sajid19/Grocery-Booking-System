import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
import { BadRequestError } from '../utils/errors';

type Source = 'body' | 'query' | 'params';

export const validate =
  (schema: ZodSchema, source: Source = 'body') =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      throw new BadRequestError('Validation failed', result.error.flatten().fieldErrors);
    }
    // Replace the request portion with the parsed (and coerced) data so downstream code
    // gets typed, normalised values.
    (req as unknown as Record<Source, unknown>)[source] = result.data;
    next();
  };
