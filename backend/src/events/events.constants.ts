export enum BackendEventName {
  USER_REGISTERED = 'user.registered',
  USER_LOGIN = 'user.login',
  TASK_CREATED = 'task.created',
  TASK_UPDATED = 'task.updated',
  TASK_DELETED = 'task.deleted',
  COMMENT_CREATED = 'comment.created',
  COMMENT_UPDATED = 'comment.updated',
  COMMENT_DELETED = 'comment.deleted',
}

export const FRONTEND_EVENT_NAMES = [
  'page.viewed',
  'task.viewed',
  'task.searched',
  'task.filtered',
] as const;

export type FrontendEventName = (typeof FRONTEND_EVENT_NAMES)[number];

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'accesstoken',
  'refreshtoken',
  'secret',
  'authorization',
  'cookie',
  'cookies',
]);

export function sanitizeRecord(
  input: Record<string, unknown> | undefined,
  depth = 0,
): Record<string, unknown> {
  if (!input || depth > 2) {
    return {};
  }

  const sanitized: Record<string, unknown> = {};
  const entries = Object.entries(input).slice(0, 15);

  for (const [key, value] of entries) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      continue;
    }

    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      value === null
    ) {
      sanitized[key] =
        typeof value === 'string' ? value.slice(0, 200) : value;
    } else if (Array.isArray(value)) {
      sanitized[key] = value
        .slice(0, 10)
        .filter(
          (item) =>
            typeof item === 'string' ||
            typeof item === 'number' ||
            typeof item === 'boolean',
        );
    } else if (typeof value === 'object') {
      sanitized[key] = sanitizeRecord(
        value as Record<string, unknown>,
        depth + 1,
      );
    }
  }

  return sanitized;
}