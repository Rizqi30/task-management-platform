import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isUUID } from 'class-validator';
import { Model } from 'mongoose';
import type { AuthenticatedUser } from '../auth/auth.constants';
import {
  BackendEventName,
  FrontendEventName,
  sanitizeRecord,
} from './events.constants';
import {
  MAX_EVENT_PAGE_LIMIT,
  QueryEventsDto,
} from './dto/query-events.dto';
import { TrackFrontendEventDto } from './dto/track-frontend-event.dto';
import { Event, EventDocument, EventSource } from './schemas/event.schema';

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    @InjectModel(Event.name)
    private readonly eventModel: Model<EventDocument>,
  ) {}

  async trackBackendEvent(params: {
    eventName: BackendEventName;
    userId: string | null;
    properties?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    try {
      await this.eventModel.create({
        eventName: params.eventName,
        userId: params.userId,
        source: EventSource.BACKEND,
        properties: sanitizeRecord(params.properties),
        metadata: sanitizeRecord(params.metadata),
      });
    } catch (error) {
      this.logger.error(
        `Failed to persist backend event "${params.eventName}"`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private validateFrontendProperties(
    eventName: FrontendEventName,
    rawProperties: Record<string, unknown>,
  ): Record<string, unknown> {
    switch (eventName) {
      case 'page.viewed': {
        const path = rawProperties.path;
        if (typeof path !== 'string' || !path.startsWith('/')) {
          throw new BadRequestException(
            'page.viewed requires properties.path starting with "/"',
          );
        }
        return { path: path.slice(0, 200) };
      }
      case 'task.viewed': {
        const taskId = rawProperties.taskId;
        if (typeof taskId !== 'string' || !isUUID(taskId)) {
          throw new BadRequestException(
            'task.viewed requires a valid UUID properties.taskId',
          );
        }
        return { taskId };
      }
      case 'task.searched': {
        const search = rawProperties.search;
        if (typeof search !== 'string' || search.trim().length === 0) {
          throw new BadRequestException(
            'task.searched requires a non-empty string properties.search',
          );
        }
        return {
          searchLength: search.trim().length,
          search: search.trim().slice(0, 100),
        };
      }
      case 'task.filtered': {
        const allowedKeys = ['status', 'priority', 'sortBy', 'sortOrder'];
        const filtered: Record<string, unknown> = {};
        for (const key of allowedKeys) {
          if (typeof rawProperties[key] === 'string') {
            filtered[key] = rawProperties[key].slice(0, 50);
          }
        }
        if (Object.keys(filtered).length === 0) {
          throw new BadRequestException(
            'task.filtered requires at least one valid filter property',
          );
        }
        return filtered;
      }
    }
  }

  async trackFrontendEvent(
    dto: TrackFrontendEventDto,
    user: AuthenticatedUser,
    metadata: Record<string, unknown>,
  ) {
    const validatedProperties = this.validateFrontendProperties(
      dto.eventName,
      dto.properties ?? {},
    );

    const created = await this.eventModel.create({
      eventName: dto.eventName,
      userId: user.id,
      source: EventSource.FRONTEND,
      properties: sanitizeRecord(validatedProperties),
      metadata: sanitizeRecord(metadata),
    });

    return {
      id: created._id.toString(),
      eventName: created.eventName,
      userId: created.userId,
      source: created.source,
      properties: created.properties,
      createdAt: created.createdAt,
    };
  }

  async findAll(query: QueryEventsDto) {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 20, MAX_EVENT_PAGE_LIMIT);
    const skip = (page - 1) * limit;
    const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

    const filter: Record<string, unknown> = {};
    if (query.eventName) {
      filter.eventName = query.eventName;
    }
    if (query.source) {
      filter.source = query.source;
    }
    if (query.userId) {
      filter.userId = query.userId;
    }

    const [items, total] = await Promise.all([
      this.eventModel
        .find(filter)
        .sort({ createdAt: sortDirection })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.eventModel.countDocuments(filter).exec(),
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