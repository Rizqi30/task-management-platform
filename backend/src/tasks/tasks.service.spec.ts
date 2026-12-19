import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { Role, TaskPriority, TaskStatus } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/auth.constants';
import { EventsService } from '../events/events.service';
import { PrismaService } from '../prisma/prisma.service';
import { TasksService } from './tasks.service';
import { BackendEventName } from '../events/events.constants';

type AsyncMock = jest.Mock<(...args: unknown[]) => Promise<unknown>>;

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

describe('TasksService', () => {
  let service: TasksService;
  let prisma: {
    task: {
      create: AsyncMock;
      findMany: AsyncMock;
      count: AsyncMock;
      findUnique: AsyncMock;
      update: AsyncMock;
      delete: AsyncMock;
    };
    $transaction: jest.Mock<(queries: Promise<unknown>[]) => Promise<unknown[]>>;
  };
  let eventsService: { trackBackendEvent: AsyncMock };

  beforeEach(() => {
    const asyncMock = () =>
      jest.fn<(...args: unknown[]) => Promise<unknown>>();

    prisma = {
      task: {
        create: asyncMock(),
        findMany: asyncMock(),
        count: asyncMock(),
        findUnique: asyncMock(),
        update: asyncMock(),
        delete: asyncMock(),
      },
      $transaction: jest.fn(async (queries: Promise<unknown>[]) =>
        Promise.all(queries),
      ),
    };
    eventsService = {
      trackBackendEvent: asyncMock(),
    };

    service = new TasksService(
      prisma as unknown as PrismaService,
      eventsService as unknown as EventsService,
    );
  });

  it('creates task with createdBy derived from authenticated user', async () => {
    prisma.task.create.mockResolvedValue({
      id: 'task-1',
      createdBy: alice.id,
      status: TaskStatus.TODO,
      priority: TaskPriority.HIGH,
    });

    await service.create(
      { title: 'New Task', priority: TaskPriority.HIGH },
      alice,
    );

    expect(prisma.task.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: 'New Task',
          priority: TaskPriority.HIGH,
          createdBy: alice.id,
        }),
      }),
    );
    expect(eventsService.trackBackendEvent).toHaveBeenCalledTimes(1);
  });

  it('scopes findAll to user.id for USER role and returns pagination meta', async () => {
    prisma.task.findMany.mockResolvedValue([{ id: 't1' }]);
    prisma.task.count.mockResolvedValue(1);

    const result = await service.findAll(
      {
        page: 1,
        limit: 10,
        status: TaskStatus.TODO,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      },
      alice,
    );

    expect(prisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          createdBy: alice.id,
          status: TaskStatus.TODO,
        }),
      }),
    );
    expect(result.meta).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });
  });

  it('throws NotFoundException when task does not exist', async () => {
    prisma.task.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing-id', alice)).rejects.toThrow(
      NotFoundException,
    );
    expect(eventsService.trackBackendEvent).not.toHaveBeenCalled();
  });

  it('throws ForbiddenException when USER accesses another user task', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 'task-bob',
      createdBy: 'bob-1',
    });

    await expect(
      service.update('task-bob', { title: 'Hacked' }, alice),
    ).rejects.toThrow(ForbiddenException);
    expect(eventsService.trackBackendEvent).not.toHaveBeenCalled();
  });

  it('allows ADMIN to delete any user task', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 'task-bob',
      createdBy: 'bob-1',
    });
    prisma.task.delete.mockResolvedValue({ id: 'task-bob' });

    const res = await service.remove('task-bob', adminUser);
    expect(res).toEqual({ message: 'Task deleted successfully' });
    expect(prisma.task.delete).toHaveBeenCalledWith({
      where: { id: 'task-bob' },
    });
    expect(eventsService.trackBackendEvent).toHaveBeenCalledTimes(1);
  });

    it('applies search OR filter, priority filter, and allowlist sorting in findAll', async () => {
    prisma.task.findMany.mockResolvedValue([]);
    prisma.task.count.mockResolvedValue(0);

    await service.findAll(
      {
        page: 1,
        limit: 10,
        search: 'auth',
        priority: TaskPriority.HIGH,
        sortBy: 'priority',
        sortOrder: 'asc',
      },
      alice,
    );

    expect(prisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          createdBy: alice.id,
          priority: TaskPriority.HIGH,
          OR: [
            { title: { contains: 'auth', mode: 'insensitive' } },
            { description: { contains: 'auth', mode: 'insensitive' } },
          ],
        },
        orderBy: { priority: 'asc' },
        skip: 0,
        take: 10,
      }),
    );
  });

  it('updates own task and tracks BackendEventName.TASK_UPDATED', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 'task-alice',
      createdBy: alice.id,
    });
    prisma.task.update.mockResolvedValue({
      id: 'task-alice',
      createdBy: alice.id,
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
    });

    const updated = await service.update(
      'task-alice',
      { status: TaskStatus.IN_PROGRESS },
      alice,
    );

    expect(updated).toEqual(
      expect.objectContaining({
        id: 'task-alice',
        status: TaskStatus.IN_PROGRESS,
      }),
    );
    expect(eventsService.trackBackendEvent).toHaveBeenCalledWith({
      eventName: BackendEventName.TASK_UPDATED,
      userId: alice.id,
      properties: {
        taskId: 'task-alice',
        status: TaskStatus.IN_PROGRESS,
        priority: TaskPriority.HIGH,
        updatedFields: ['status'],
      },
    });
  });
});