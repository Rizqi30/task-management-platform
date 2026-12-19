import { BadRequestException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { jest } from '@jest/globals';
import type { AuthenticatedUser } from '../auth/auth.constants';
import { BackendEventName } from './events.constants';
import { EventsService } from './events.service';
import { EventSource } from './schemas/event.schema';

const alice: AuthenticatedUser = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Alice',
  email: 'alice@taskplatform.local',
  role: Role.USER,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('EventsService', () => {
  let service: EventsService;
  let eventModel: {
    create: jest.Mock<() => Promise<unknown>>;
    find: jest.Mock;
    countDocuments: jest.Mock;
  };

  beforeEach(() => {
    const execMock = jest.fn<() => Promise<unknown[]>>().mockResolvedValue([]);
    const leanMock = jest.fn().mockReturnValue({ exec: execMock });
    const limitMock = jest.fn().mockReturnValue({ lean: leanMock });
    const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
    const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

    eventModel = {
      create: jest.fn<() => Promise<unknown>>().mockResolvedValue({
        _id: { toString: () => 'evt-1' },
        eventName: 'page.viewed',
        userId: alice.id,
        source: EventSource.FRONTEND,
        properties: { path: '/tasks' },
        createdAt: new Date(),
      }),
      find: jest.fn().mockReturnValue({ sort: sortMock }),
      countDocuments: jest.fn().mockReturnValue({
        exec: jest.fn<() => Promise<number>>().mockResolvedValue(0),
      }),
    };

    service = new EventsService(eventModel as never);
  });

  it('forces source=BACKEND and strips sensitive keys on backend events', async () => {
    await service.trackBackendEvent({
      eventName: BackendEventName.USER_LOGIN,
      userId: alice.id,
      properties: { role: Role.USER, password: 'secret', token: 'jwt-123' },
    });

    expect(eventModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        eventName: BackendEventName.USER_LOGIN,
        userId: alice.id,
        source: EventSource.BACKEND,
        properties: { role: Role.USER },
      }),
    );
  });

  it('forces source=FRONTEND and derives userId from authenticated user', async () => {
    const result = await service.trackFrontendEvent(
      { eventName: 'page.viewed', properties: { path: '/tasks' } },
      alice,
      { userAgent: 'Mozilla/5.0' },
    );

    expect(eventModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        eventName: 'page.viewed',
        userId: alice.id,
        source: EventSource.FRONTEND,
        properties: { path: '/tasks' },
      }),
    );
    expect(result.source).toBe(EventSource.FRONTEND);
  });

  it('rejects invalid frontend event properties', async () => {
    await expect(
      service.trackFrontendEvent(
        { eventName: 'task.viewed', properties: { taskId: 'bad-uuid' } },
        alice,
        {},
      ),
    ).rejects.toThrow(BadRequestException);
  });

    it('lists events with filters, ascending time sort, and pagination metadata', async () => {
    const mockEvents = [
      {
        _id: 'evt-1',
        eventName: 'task.created',
        userId: alice.id,
        source: EventSource.BACKEND,
        createdAt: new Date(),
      },
    ];
    const execMock = jest
      .fn<() => Promise<unknown[]>>()
      .mockResolvedValue(mockEvents);
    const leanMock = jest.fn().mockReturnValue({ exec: execMock });
    const limitMock = jest.fn().mockReturnValue({ lean: leanMock });
    const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
    const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

    eventModel.find.mockReturnValue({ sort: sortMock });
    eventModel.countDocuments.mockReturnValue({
      exec: jest.fn<() => Promise<number>>().mockResolvedValue(1),
    });

    const result = await service.findAll({
      page: 1,
      limit: 10,
      eventName: 'task.created',
      source: EventSource.BACKEND,
      userId: alice.id,
      sortOrder: 'asc',
    });

    expect(eventModel.find).toHaveBeenCalledWith({
      eventName: 'task.created',
      source: EventSource.BACKEND,
      userId: alice.id,
    });
    expect(sortMock).toHaveBeenCalledWith({ createdAt: 1 });
    expect(skipMock).toHaveBeenCalledWith(0);
    expect(limitMock).toHaveBeenCalledWith(10);
    expect(result).toEqual({
      data: mockEvents,
      meta: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
      },
    });
  });
});