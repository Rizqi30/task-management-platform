import type { TaskPriority, TaskStatus } from '@/types/task';

const STATUS_STYLES: Record<TaskStatus, { label: string; className: string }> =
  {
    TODO: {
      label: 'To Do',
      className: 'bg-slate-100 text-slate-700',
    },
    IN_PROGRESS: {
      label: 'In Progress',
      className: 'bg-blue-100 text-blue-800',
    },
    DONE: {
      label: 'Done',
      className: 'bg-emerald-100 text-emerald-800',
    },
  };

const PRIORITY_STYLES: Record<
  TaskPriority,
  { label: string; className: string }
> = {
  LOW: {
    label: 'Low',
    className: 'bg-slate-100 text-slate-600',
  },
  MEDIUM: {
    label: 'Medium',
    className: 'bg-amber-100 text-amber-800',
  },
  HIGH: {
    label: 'High',
    className: 'bg-rose-100 text-rose-800',
  },
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${style.className}`}
    >
      {style.label}
    </span>
  );
}

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  const style = PRIORITY_STYLES[priority];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${style.className}`}
    >
      {style.label}
    </span>
  );
}