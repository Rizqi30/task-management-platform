import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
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

@ApiTags('Events')
@ApiCookieAuth()
@Controller('events')
@UseGuards(JwtAuthGuard)
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post()
  @ApiOperation({
    summary:
      'Ingest validated frontend interaction event (source forced to FRONTEND)',
  })
  @ApiResponse({ status: 201, description: 'Frontend event recorded' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'Query MongoDB event logs (ADMIN only)' })
  @ApiResponse({ status: 200, description: 'Paginated event logs' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - ADMIN role required' })
  async findAll(@Query() query: QueryEventsDto) {
    return this.eventsService.findAll(query);
  }
}