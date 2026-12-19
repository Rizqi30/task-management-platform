import type {
  CreateCommentPayload,
  QueryCommentsParams,
  TaskComment,
} from '@/types/comment';
import type { PaginatedResponse } from '@/types/task';
import { apiFetch } from './api';

export async function getTaskComments(
  taskId: string,
  params: QueryCommentsParams = {},
): Promise<PaginatedResponse<TaskComment>> {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.userId) query.set('userId', params.userId);
  if (params.sortBy) query.set('sortBy', params.sortBy);
  if (params.sortOrder) query.set('sortOrder', params.sortOrder);

  const qs = query.toString();
  return apiFetch<PaginatedResponse<TaskComment>>(
    `/tasks/${taskId}/comments${qs ? `?${qs}` : ''}`,
    {
      method: 'GET',
      cache: 'no-store',
    },
  );
}

export async function createTaskComment(
  taskId: string,
  payload: CreateCommentPayload,
): Promise<{ comment: TaskComment }> {
  return apiFetch<{ comment: TaskComment }>(`/tasks/${taskId}/comments`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateTaskComment(
  commentId: string,
  payload: CreateCommentPayload,
): Promise<{ comment: TaskComment }> {
  return apiFetch<{ comment: TaskComment }>(`/comments/${commentId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteTaskComment(
  commentId: string,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/comments/${commentId}`, {
    method: 'DELETE',
  });
}