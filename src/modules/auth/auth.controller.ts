import { Request, Response } from 'express';
import * as authService from './auth.service';
import type { LoginInput, RegisterInput } from './auth.schema';

export const register = async (req: Request, res: Response): Promise<void> => {
  const result = await authService.register(req.body as RegisterInput);
  res.status(201).json(result);
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const result = await authService.login(req.body as LoginInput);
  res.status(200).json(result);
};
