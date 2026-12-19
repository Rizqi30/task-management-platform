import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/auth.constants';
import {
  assertOwnerOrAdmin,
  buildTaskScopeWhere,
} from '../auth/authorization.utils';
import { BackendEventName } from '../events/events.constants';
import { EventsService } from '../events/events.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDto } from './dto/create-task.dto';
import {
  MAX_TASK_PAGE_LIMIT,
  QueryTasksDto,
  SortOrder,
  TaskSortField,
} from './dto/query-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

const TASK_SELECT = {
  id: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
  creator: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
  _count: {
    select: {
      comments: true,
    },
  },
} satisfies Prisma.TaskSelect;

function buildTaskOrderBy(
  sortBy: TaskSortField,
  sortOrder: SortOrder,
): Prisma.TaskOrderByWithRelationInput {
  const orderMap: Record<TaskSortField, Prisma.TaskOrderByWithRelationInput> =
    {
      createdAt: { createdAt: sortOrder },
      updatedAt: { updatedAt: sortOrder },
      title: { title: sortOrder },
      status: { status: sortOrder },
      priority: { priority: sortOrder },
    };

  return orderMap[sortBy];
}

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventsService: EventsService,
  ) {}

  async create(dto: CreateTaskDto, user: AuthenticatedUser) {
    const task = await this.prisma.task.create({
      data: {
        title: dto.title,
        description: dto.description ? dto.description : null,
        status: dto.status,
        priority: dto.priority,
        createdBy: user.id,
      },
      select: TASK_SELECT,
    });

    await this.eventsService.trackBackendEvent({
      eventName: BackendEventName.TASK_CREATED,
      userId: user.id,
      properties: {
        taskId: task.id,
        status: task.status,
        priority: task.priority,
      },
    });

    return task;
  }

  async findAll(query: QueryTasksDto, user: AuthenticatedUser) {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 10, MAX_TASK_PAGE_LIMIT);
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    const scopeWhere = buildTaskScopeWhere(user, query.createdBy);

    const where: Prisma.TaskWhereInput = {
      ...scopeWhere,
      ...(query.status ? { status: query.status } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const orderBy = buildTaskOrderBy(
      query.sortBy ?? 'createdAt',
      query.sortOrder ?? 'desc',
    );

    const [items, total] = await this.prisma.$transaction([
      this.prisma.task.findMany({
        where,
        select: TASK_SELECT,
        orderBy,
        skip,
        take: limit,
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      data: items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      select: TASK_SELECT,
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    assertOwnerOrAdmin(task.createdBy, user, 'task');

    return task;
  }

  async update(id: string, dto: UpdateTaskDto, user: AuthenticatedUser) {
    const existing = await this.prisma.task.findUnique({
      where: { id },
      select: { id: true, createdBy: true },
    });

    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    assertOwnerOrAdmin(existing.createdBy, user, 'task');

    const updated = await this.prisma.task.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.description !== undefined && {
          description: dto.description === '' ? null : dto.description,
        }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.priority !== undefined && { priority: dto.priority }),
      },
      select: TASK_SELECT,
    });

    await this.eventsService.trackBackendEvent({
      eventName: BackendEventName.TASK_UPDATED,
      userId: user.id,
      properties: {
        taskId: updated.id,
        status: updated.status,
        priority: updated.priority,
        updatedFields: Object.keys(dto),
      },
    });

    return updated;
  }

  async remove(id: string, user: AuthenticatedUser) {
    const existing = await this.prisma.task.findUnique({
      where: { id },
      select: { id: true, createdBy: true },
    });

    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    assertOwnerOrAdmin(existing.createdBy, user, 'task');

    await this.prisma.task.delete({ where: { id } });

    await this.eventsService.trackBackendEvent({
      eventName: BackendEventName.TASK_DELETED,
      userId: user.id,
      properties: { taskId: id },
    });

    return { message: 'Task deleted successfully' };
  }
}