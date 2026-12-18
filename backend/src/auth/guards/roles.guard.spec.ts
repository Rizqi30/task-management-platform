import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import type { AuthenticatedUser } from '../auth.constants';
import { RolesGuard } from './roles.guard';
import { jest } from '@jest/globals';

function createMockContext(user?: AuthenticatedUser): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

const makeUser = (role: Role): AuthenticatedUser => ({
  id: 'user-1',
  name: 'Test User',
  email: 'test@taskplatform.local',
  role,
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('RolesGuard', () => {
  let reflector: Reflector;
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  it('allows access when no roles metadata is defined', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(createMockContext())).toBe(true);
  });

  it('throws UnauthorizedException when user is missing', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ADMIN]);
    expect(() => guard.canActivate(createMockContext(undefined))).toThrow(
      UnauthorizedException,
    );
  });

  it('throws ForbiddenException when USER accesses ADMIN-only route', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ADMIN]);
    expect(() =>
      guard.canActivate(createMockContext(makeUser(Role.USER))),
    ).toThrow(ForbiddenException);
  });

  it('allows ADMIN to access ADMIN-only route', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ADMIN]);
    expect(guard.canActivate(createMockContext(makeUser(Role.ADMIN)))).toBe(
      true,
    );
  });
});