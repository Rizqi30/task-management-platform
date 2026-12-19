import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth/auth.constants';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { QueryEventsDto } from './dto/query-events.dto';
import { TrackFrontendEventDto } from './dto/track-frontend-event.dto';
import { EventsService } from './events.service';

@Controller('events')
@UseGuards(JwtAuthGuard)
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post()
  async trackFrontendEvent(
    @Body() dto: TrackFrontendEventDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const userAgent = req.headers['user-agent'];
    const event = await this.eventsService.trackFrontendEvent(dto, user, {
      userAgent: typeof userAgent === 'string' ? userAgent : 'unknown',
    });

    return { event };
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  async findAll(@Query() query: QueryEventsDto) {
    return this.eventsService.findAll(query);
  }
}