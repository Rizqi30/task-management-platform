import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { BackendEventName } from '../events/events.constants';
import { EventsService } from '../events/events.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

type AsyncMock = jest.Mock<(...args: unknown[]) => Promise<unknown>>;

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      findUnique: AsyncMock;
      create: AsyncMock;
      findMany: AsyncMock;
    };
  };
  let jwtService: { signAsync: AsyncMock };
  let eventsService: { trackBackendEvent: AsyncMock };

  beforeEach(() => {
    const asyncMock = () =>
      jest.fn<(...args: unknown[]) => Promise<unknown>>();

    prisma = {
      user: {
        findUnique: asyncMock(),
        create: asyncMock(),
        findMany: asyncMock(),
      },
    };
    jwtService = {
      signAsync: asyncMock(),
    };
    eventsService = {
      trackBackendEvent: asyncMock(),
    };

    service = new AuthService(
      prisma as unknown as PrismaService,
      jwtService as unknown as JwtService,
      eventsService as unknown as EventsService,
    );
  });

  it('registers user with hashed password, role USER, no password returned, and tracks user.registered', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async (args: unknown) => {
      const { data } = args as { data: { name: string; email: string; role: Role } };
      return {
        id: 'user-1',
        name: data.name,
        email: data.email,
        role: data.role,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    });

    const user = await service.register({
      name: '  Alice  ',
      email: 'ALICE@taskplatform.local',
      password: 'Password123!',
    });

    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Alice',
          email: 'alice@taskplatform.local',
          role: Role.USER,
          password: expect.stringMatching(/^\$2[aby]\$/),
        }),
      }),
    );
    expect(user).not.toHaveProperty('password');
    expect(eventsService.trackBackendEvent).toHaveBeenCalledWith({
      eventName: BackendEventName.USER_REGISTERED,
      userId: 'user-1',
      properties: { role: Role.USER },
    });
  });

  it('throws ConflictException when email already exists', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'existing-1' });

    await expect(
      service.register({
        name: 'Alice',
        email: 'alice@taskplatform.local',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);
    expect(eventsService.trackBackendEvent).not.toHaveBeenCalled();
  });

  it('logs in valid user, returns accessToken + sanitized user, and tracks user.login', async () => {
    const passwordHash = await bcrypt.hash('User123!', 4);
    prisma.user.findUnique.mockResolvedValue({
      id: 'alice-1',
      name: 'Alice',
      email: 'alice@taskplatform.local',
      role: Role.USER,
      password: passwordHash,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    jwtService.signAsync.mockResolvedValue('signed-jwt-token');

    const result = await service.login({
      email: 'alice@taskplatform.local',
      password: 'User123!',
    });

    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.user).not.toHaveProperty('password');
    expect(eventsService.trackBackendEvent).toHaveBeenCalledWith({
      eventName: BackendEventName.USER_LOGIN,
      userId: 'alice-1',
      properties: { role: Role.USER },
    });
  });

  it('throws UnauthorizedException on wrong password and does not track login event', async () => {
    const passwordHash = await bcrypt.hash('User123!', 4);
    prisma.user.findUnique.mockResolvedValue({
      id: 'alice-1',
      name: 'Alice',
      email: 'alice@taskplatform.local',
      role: Role.USER,
      password: passwordHash,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      service.login({
        email: 'alice@taskplatform.local',
        password: 'WrongPassword!',
      }),
    ).rejects.toThrow(UnauthorizedException);
    expect(eventsService.trackBackendEvent).not.toHaveBeenCalled();
  });
});