import type { SortOrder } from './task';

export type EventSource = 'BACKEND' | 'FRONTEND';

export type FrontendEventName =
  | 'page.viewed'
  | 'task.viewed'
  | 'task.searched'
  | 'task.filtered';

export interface EventLog {
  _id: string;
  eventName: string;
  userId: string | null;
  source: EventSource;
  properties: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface QueryEventsParams {
  page?: number;
  limit?: number;
  eventName?: string;
  source?: EventSource | '';
  userId?: string;
  sortOrder?: SortOrder;
}