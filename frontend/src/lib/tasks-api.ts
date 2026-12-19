import type {
  CreateTaskPayload,
  PaginatedResponse,
  QueryTasksParams,
  Task,
  UpdateTaskPayload,
} from '@/types/task';
import { apiFetch } from './api';

export async function getTasks(
  params: QueryTasksParams = {},
): Promise<PaginatedResponse<Task>> {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.status) query.set('status', params.status);
  if (params.priority) query.set('priority', params.priority);
  if (params.sortBy) query.set('sortBy', params.sortBy);
  if (params.sortOrder) query.set('sortOrder', params.sortOrder);

  const qs = query.toString();
  return apiFetch<PaginatedResponse<Task>>(`/tasks${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function getTaskById(id: string): Promise<{ task: Task }> {
  return apiFetch<{ task: Task }>(`/tasks/${id}`, {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function createTask(
  payload: CreateTaskPayload,
): Promise<{ task: Task }> {
  return apiFetch<{ task: Task }>('/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateTask(
  id: string,
  payload: UpdateTaskPayload,
): Promise<{ task: Task }> {
  return apiFetch<{ task: Task }>(`/tasks/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteTask(id: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/tasks/${id}`, {
    method: 'DELETE',
  });
}