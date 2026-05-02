import { Role, User } from '@prisma/client';
import { prisma } from '../../prisma/client';
import { hashPassword, verifyPassword } from '../../utils/hash';
import { signAccessToken } from '../../utils/jwt';
import { ConflictError, UnauthorizedError } from '../../utils/errors';
import type { LoginInput, RegisterInput } from './auth.schema';

const toPublicUser = (user: User) => ({
  id: user.id,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

const issueToken = (user: User) =>
  signAccessToken({ sub: user.id, email: user.email, role: user.role });

export const register = async (input: RegisterInput) => {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new ConflictError('Email already registered');
  }

  const passwordHash = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      role: Role.USER,
    },
  });

  return { user: toPublicUser(user), token: issueToken(user) };
};

export const login = async (input: LoginInput) => {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const ok = user
    ? await verifyPassword(input.password, user.passwordHash)
    : await verifyPassword(input.password, '$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva');

  if (!user || !ok) {
    throw new UnauthorizedError('Invalid email or password');
  }

  return { user: toPublicUser(user), token: issueToken(user) };
};
