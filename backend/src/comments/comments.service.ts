import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/auth.constants';
import { assertOwnerOrAdmin } from '../auth/authorization.utils';
import { BackendEventName } from '../events/events.constants';
import { EventsService } from '../events/events.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import {
  CommentSortField,
  CommentSortOrder,
  MAX_COMMENT_PAGE_LIMIT,
  QueryCommentsDto,
} from './dto/query-comments.dto';

const COMMENT_SELECT = {
  id: true,
  taskId: true,
  userId: true,
  content: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      id: true,
      name: true,
      role: true,
    },
  },
} satisfies Prisma.CommentSelect;

function buildCommentOrderBy(
  sortBy: CommentSortField,
  sortOrder: CommentSortOrder,
): Prisma.CommentOrderByWithRelationInput {
  const orderMap: Record<
    CommentSortField,
    Prisma.CommentOrderByWithRelationInput
  > = {
    createdAt: { createdAt: sortOrder },
    updatedAt: { updatedAt: sortOrder },
  };

  return orderMap[sortBy];
}

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventsService: EventsService,
  ) {}

  private async assertTaskAccessible(
    taskId: string,
    user: AuthenticatedUser,
  ): Promise<void> {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      select: { id: true, createdBy: true },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    assertOwnerOrAdmin(task.createdBy, user, 'task');
  }

  async create(
    taskId: string,
    dto: CreateCommentDto,
    user: AuthenticatedUser,
  ) {
    await this.assertTaskAccessible(taskId, user);

    const comment = await this.prisma.comment.create({
      data: {
        taskId,
        userId: user.id,
        content: dto.content,
      },
      select: COMMENT_SELECT,
    });

    await this.eventsService.trackBackendEvent({
      eventName: BackendEventName.COMMENT_CREATED,
      userId: user.id,
      properties: {
        commentId: comment.id,
        taskId,
      },
    });

    return comment;
  }

  async findByTask(
    taskId: string,
    query: QueryCommentsDto,
    user: AuthenticatedUser,
  ) {
    await this.assertTaskAccessible(taskId, user);

    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 10, MAX_COMMENT_PAGE_LIMIT);
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    const where: Prisma.CommentWhereInput = {
      taskId,
      ...(query.userId ? { userId: query.userId } : {}),
      ...(search
        ? {
            content: {
              contains: search,
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const orderBy = buildCommentOrderBy(
      query.sortBy ?? 'createdAt',
      query.sortOrder ?? 'desc',
    );

    const [items, total] = await this.prisma.$transaction([
      this.prisma.comment.findMany({
        where,
        select: COMMENT_SELECT,
        orderBy,
        skip,
        take: limit,
      }),
      this.prisma.comment.count({ where }),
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
}