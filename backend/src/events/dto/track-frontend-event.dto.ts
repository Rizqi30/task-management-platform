import { IsIn, IsObject, IsOptional } from 'class-validator';
import {
  FRONTEND_EVENT_NAMES,
  type FrontendEventName,
} from '../events.constants';

export class TrackFrontendEventDto {
  @IsIn(FRONTEND_EVENT_NAMES)
  eventName: FrontendEventName;

  @IsOptional()
  @IsObject()
  properties?: Record<string, unknown>;
}