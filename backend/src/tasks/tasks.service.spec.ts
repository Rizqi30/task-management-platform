import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role, TaskPriority, TaskStatus } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/auth.constants';
import { PrismaService } from '../prisma/prisma.service';
import { TasksService } from './tasks.service';
import { jest } from '@jest/globals';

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
      create: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      task: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      $transaction: jest.fn(async (queries: Promise<unknown>[]) =>
        Promise.all(queries),
      ),
    };

    service = new TasksService(prisma as unknown as PrismaService);
  });

  it('creates task with createdBy derived from authenticated user', async () => {
    prisma.task.create.mockResolvedValue({ id: 'task-1', createdBy: alice.id });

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
  });

  it('throws ForbiddenException when USER accesses another user task', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 'task-bob',
      createdBy: 'bob-1',
    });

    await expect(
      service.update('task-bob', { title: 'Hacked' }, alice),
    ).rejects.toThrow(ForbiddenException);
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
  });
});