import type { LoginPayload, RegisterPayload, User } from '@/types/auth';
import { apiFetch } from './api';

export async function registerRequest(
  payload: RegisterPayload,
): Promise<{ user: User }> {
  return apiFetch<{ user: User }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginRequest(
  payload: LoginPayload,
): Promise<{ user: User }> {
  return apiFetch<{ user: User }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getMeRequest(): Promise<{ user: User }> {
  return apiFetch<{ user: User }>('/auth/me', {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function logoutRequest(): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/auth/logout', {
    method: 'POST',
  });
}