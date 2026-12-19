import type { Role } from './auth';
import type { SortOrder } from './task';

export type CommentSortField = 'createdAt' | 'updatedAt';

export interface CommentAuthor {
  id: string;
  name: string;
  role: Role;
}

export interface TaskComment {
  id: string;
  taskId: string;
  userId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  user: CommentAuthor;
}

export interface QueryCommentsParams {
  page?: number;
  limit?: number;
  search?: string;
  userId?: string;
  sortBy?: CommentSortField;
  sortOrder?: SortOrder;
}

export interface CreateCommentPayload {
  content: string;
}