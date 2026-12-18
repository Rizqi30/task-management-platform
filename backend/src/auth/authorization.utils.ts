import { ForbiddenException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import type { AuthenticatedUser } from './auth.constants';

export function isAdmin(user: AuthenticatedUser): boolean {
  return user.role === Role.ADMIN;
}

export function assertOwnerOrAdmin(
  ownerId: string,
  user: AuthenticatedUser,
  resourceName = 'resource',
): void {
  if (isAdmin(user) || ownerId === user.id) {
    return;
  }

  throw new ForbiddenException(
    `You do not have permission to access this ${resourceName}`,
  );
}

export function buildTaskScopeWhere(
  user: AuthenticatedUser,
  requestedCreatorId?: string,
): Prisma.TaskWhereInput {
  if (isAdmin(user)) {
    return requestedCreatorId ? { createdBy: requestedCreatorId } : {};
  }

  // Non-admin users can only query tasks they own, ignoring external createdBy filters
  return { createdBy: user.id };
}