import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import type { AuthenticatedUser } from './auth.constants';
import { assertOwnerOrAdmin, buildTaskScopeWhere } from './authorization.utils';

const adminUser: AuthenticatedUser = {
  id: 'admin-1',
  name: 'Admin',
  email: 'admin@taskplatform.local',
  role: Role.ADMIN,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const alice: AuthenticatedUser = {
  id: 'alice-1',
  name: 'Alice',
  email: 'alice@taskplatform.local',
  role: Role.USER,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('authorization.utils', () => {
  describe('assertOwnerOrAdmin', () => {
    it('allows owner to access their own resource', () => {
      expect(() => assertOwnerOrAdmin('alice-1', alice, 'task')).not.toThrow();
    });

    it('allows ADMIN to access another user resource', () => {
      expect(() =>
        assertOwnerOrAdmin('alice-1', adminUser, 'task'),
      ).not.toThrow();
    });

    it('throws ForbiddenException when USER accesses another user resource', () => {
      expect(() => assertOwnerOrAdmin('bob-1', alice, 'task')).toThrow(
        ForbiddenException,
      );
    });
  });

  describe('buildTaskScopeWhere', () => {
    it('forces createdBy = user.id for USER even if another creatorId is requested', () => {
      expect(buildTaskScopeWhere(alice, 'bob-1')).toEqual({
        createdBy: 'alice-1',
      });
    });

    it('allows ADMIN to view all tasks or filter by requestedCreatorId', () => {
      expect(buildTaskScopeWhere(adminUser)).toEqual({});
      expect(buildTaskScopeWhere(adminUser, 'alice-1')).toEqual({
        createdBy: 'alice-1',
      });
    });
  });
});