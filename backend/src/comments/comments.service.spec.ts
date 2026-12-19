import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { Role } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/auth.constants';
import { EventsService } from '../events/events.service';
import { PrismaService } from '../prisma/prisma.service';
import { CommentsService } from './comments.service';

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

describe('CommentsService', () => {
  let service: CommentsService;
  let prisma: {
    task: { findUnique: AsyncMock };
    comment: {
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
      task: { findUnique: asyncMock() },
      comment: {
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

    service = new CommentsService(
      prisma as unknown as PrismaService,
      eventsService as unknown as EventsService,
    );
  });

  it('throws NotFoundException when task does not exist', async () => {
    prisma.task.findUnique.mockResolvedValue(null);

    await expect(
      service.create('missing-task', { content: 'Hello' }, alice),
    ).rejects.toThrow(NotFoundException);
    expect(eventsService.trackBackendEvent).not.toHaveBeenCalled();
  });

  it('throws ForbiddenException when USER comments on another user task', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 'task-bob',
      createdBy: 'bob-1',
    });

    await expect(
      service.create('task-bob', { content: 'Unauthorized comment' }, alice),
    ).rejects.toThrow(ForbiddenException);
    expect(eventsService.trackBackendEvent).not.toHaveBeenCalled();
  });

  it('creates comment with userId derived from authenticated user', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 'task-alice',
      createdBy: alice.id,
    });
    prisma.comment.create.mockResolvedValue({
      id: 'comment-1',
      taskId: 'task-alice',
      userId: alice.id,
      content: 'Progress update',
    });

    await service.create('task-alice', { content: 'Progress update' }, alice);

    expect(prisma.comment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          taskId: 'task-alice',
          userId: alice.id,
          content: 'Progress update',
        },
      }),
    );
    expect(eventsService.trackBackendEvent).toHaveBeenCalledTimes(1);
  });

  it('lists comments with pagination, search, userId filter, and allowlist sort', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 'task-bob',
      createdBy: 'bob-1',
    });
    prisma.comment.findMany.mockResolvedValue([{ id: 'c1' }]);
    prisma.comment.count.mockResolvedValue(1);

    const result = await service.findByTask(
      'task-bob',
      {
        page: 1,
        limit: 10,
        search: 'schema',
        userId: 'bob-1',
        sortBy: 'createdAt',
        sortOrder: 'asc',
      },
      adminUser,
    );

    expect(prisma.comment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          taskId: 'task-bob',
          userId: 'bob-1',
          content: { contains: 'schema', mode: 'insensitive' },
        },
        orderBy: { createdAt: 'asc' },
      }),
    );
    expect(result.meta).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });
  });

  it('allows owner to update comment and tracks comment.updated', async () => {
    prisma.comment.findUnique.mockResolvedValue({
      id: 'c-1',
      taskId: 'task-alice',
      userId: alice.id,
    });
    prisma.comment.update.mockResolvedValue({
      id: 'c-1',
      taskId: 'task-alice',
      userId: alice.id,
      content: 'Edited content',
    });

    const updated = await service.update(
      'c-1',
      { content: 'Edited content' },
      alice,
    );

    expect(updated.content).toBe('Edited content');
    expect(eventsService.trackBackendEvent).toHaveBeenCalledWith({
      eventName: 'comment.updated',
      userId: alice.id,
      properties: { commentId: 'c-1', taskId: 'task-alice' },
    });
  });

  it('throws ForbiddenException when USER deletes another user comment', async () => {
    prisma.comment.findUnique.mockResolvedValue({
      id: 'c-bob',
      taskId: 'task-alice',
      userId: 'bob-1',
    });

    await expect(service.remove('c-bob', alice)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.comment.delete).not.toHaveBeenCalled();
    expect(eventsService.trackBackendEvent).not.toHaveBeenCalled();
  });

  it('allows ADMIN to delete any comment and tracks comment.deleted', async () => {
    prisma.comment.findUnique.mockResolvedValue({
      id: 'c-bob',
      taskId: 'task-alice',
      userId: 'bob-1',
    });
    prisma.comment.delete.mockResolvedValue({ id: 'c-bob' });

    const res = await service.remove('c-bob', adminUser);
    expect(res).toEqual({ message: 'Comment deleted successfully' });
    expect(eventsService.trackBackendEvent).toHaveBeenCalledWith({
      eventName: 'comment.deleted',
      userId: adminUser.id,
      properties: { commentId: 'c-bob', taskId: 'task-alice' },
    });
  });
});