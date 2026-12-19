import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsObject, IsOptional } from 'class-validator';
import {
  FRONTEND_EVENT_NAMES,
  type FrontendEventName,
} from '../events.constants';

export class TrackFrontendEventDto {
  @ApiProperty({
    enum: [...FRONTEND_EVENT_NAMES],
    example: 'page.viewed',
  })
  @IsIn(FRONTEND_EVENT_NAMES)
  eventName: FrontendEventName;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    example: { path: '/tasks' },
  })
  @IsOptional()
  @IsObject()
  properties?: Record<string, unknown>;
}