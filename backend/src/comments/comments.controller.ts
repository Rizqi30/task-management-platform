import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.constants';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { QueryCommentsDto } from './dto/query-comments.dto';

@ApiTags('Comments')
@ApiCookieAuth()
@Controller('tasks/:taskId/comments')
@UseGuards(JwtAuthGuard)
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Post()
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({ summary: 'Create a comment on an accessible task' })
  @ApiResponse({ status: 201, description: 'Comment created' })
  @ApiResponse({ status: 400, description: 'Validation error or invalid UUID' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Task not found' })
  async create(
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const comment = await this.commentsService.create(taskId, dto, user);
    return { comment };
  }

  @Get()
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({
    summary:
      'List comments on an accessible task with pagination, search, author filter (userId), and allowlist sorting',
  })
  @ApiResponse({ status: 200, description: 'Paginated comments list' })
  @ApiResponse({ status: 400, description: 'Validation error or invalid UUID' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Task not found' })
  async findByTask(
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Query() query: QueryCommentsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.commentsService.findByTask(taskId, query, user);
  }
}