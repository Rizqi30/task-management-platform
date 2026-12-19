import type {
  EventLog,
  FrontendEventName,
  QueryEventsParams,
} from '@/types/event';
import type { PaginatedResponse } from '@/types/task';
import { apiFetch } from './api';

export async function trackFrontendEvent(
  eventName: FrontendEventName,
  properties?: Record<string, unknown>,
): Promise<void> {
  try {
    await apiFetch('/events', {
      method: 'POST',
      body: JSON.stringify({ eventName, properties }),
    });
  } catch {
    // Non-blocking telemetry: avoid disrupting core user workflows
  }
}

export async function getEvents(
  params: QueryEventsParams = {},
): Promise<PaginatedResponse<EventLog>> {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.eventName?.trim()) query.set('eventName', params.eventName.trim());
  if (params.source) query.set('source', params.source);
  if (params.userId?.trim()) query.set('userId', params.userId.trim());
  if (params.sortOrder) query.set('sortOrder', params.sortOrder);

  const qs = query.toString();
  return apiFetch<PaginatedResponse<EventLog>>(`/events${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    cache: 'no-store',
  });
}