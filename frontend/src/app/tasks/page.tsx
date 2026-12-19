'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { DeleteConfirmModal } from '@/components/DeleteConfirmModal';
import { Navbar } from '@/components/Navbar';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { TaskPriorityBadge, TaskStatusBadge } from '@/components/TaskBadges';
import { TaskFormModal } from '@/components/TaskFormModal';
import { useAuth } from '@/context/AuthContext';
import { usePageViewTracking } from '@/hooks/usePageViewTracking';
import { ApiError } from '@/lib/api';
import { trackFrontendEvent } from '@/lib/events-api';
import {
  createTask,
  deleteTask,
  getTasks,
  updateTask,
} from '@/lib/tasks-api';
import type {
  CreateTaskPayload,
  PaginationMeta,
  SortOrder,
  Task,
  TaskPriority,
  TaskSortField,
  TaskStatus,
} from '@/types/task';

export default function TasksPage() {
  const { user } = useAuth();
  usePageViewTracking('/tasks');

  const [tasks, setTasks] = useState<Task[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [sortBy, setSortBy] = useState<TaskSortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      if (next !== debouncedSearch) {
        setDebouncedSearch(next);
        setPage(1);
        if (next.length > 0) {
          void trackFrontendEvent('task.searched', { search: next });
        }
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  const queryKey = user
    ? JSON.stringify({
        userId: user.id,
        page,
        limit,
        debouncedSearch,
        statusFilter,
        priorityFilter,
        sortBy,
        sortOrder,
        reloadKey,
      })
    : null;

  const isLoading = Boolean(queryKey) && loadedKey !== queryKey;

  useEffect(() => {
    if (!queryKey) return;
    let active = true;

    getTasks({
      page,
      limit,
      search: debouncedSearch,
      status: statusFilter,
      priority: priorityFilter,
      sortBy,
      sortOrder,
    })
      .then((response) => {
        if (!active) return;
        setTasks(response.data);
        setMeta(response.meta);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Failed to load tasks. Please try again.',
        );
      })
      .finally(() => {
        if (active) {
          setLoadedKey(queryKey);
        }
      });

    return () => {
      active = false;
    };
  }, [
    queryKey,
    page,
    limit,
    debouncedSearch,
    statusFilter,
    priorityFilter,
    sortBy,
    sortOrder,
  ]);

  function canManageTask(task: Task): boolean {
    if (!user) return false;
    return user.role === 'ADMIN' || user.id === task.createdBy;
  }

  function trackTaskFilterChange(next: {
    status?: TaskStatus | '';
    priority?: TaskPriority | '';
    sortBy?: TaskSortField;
    sortOrder?: SortOrder;
  }) {
    const payload: Record<string, string> = {
      sortBy: next.sortBy ?? sortBy,
      sortOrder: next.sortOrder ?? sortOrder,
    };
    const effectiveStatus =
      next.status !== undefined ? next.status : statusFilter;
    const effectivePriority =
      next.priority !== undefined ? next.priority : priorityFilter;

    if (effectiveStatus) payload.status = effectiveStatus;
    if (effectivePriority) payload.priority = effectivePriority;

    void trackFrontendEvent('task.filtered', payload);
  }

  async function handleCreate(payload: CreateTaskPayload) {
    await createTask(payload);
    setIsCreateOpen(false);
    setFeedback('Task created successfully.');
    setPage(1);
    setReloadKey((prev) => prev + 1);
  }

  async function handleUpdate(payload: CreateTaskPayload) {
    if (!editingTask) return;
    await updateTask(editingTask.id, payload);
    setEditingTask(null);
    setFeedback('Task updated successfully.');
    setReloadKey((prev) => prev + 1);
  }

  async function handleDelete() {
    if (!deletingTask) return;
    setIsDeleting(true);
    setError(null);

    try {
      await deleteTask(deletingTask.id);
      setDeletingTask(null);
      setFeedback('Task deleted successfully.');
      if (tasks.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        setReloadKey((prev) => prev + 1);
      }
    } catch (err) {
      setDeletingTask(null);
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete task.',
      );
    } finally {
      setIsDeleting(false);
    }
  }

  function handleResetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('');
    setPriorityFilter('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  }

  function getTaskAccentClass(status: TaskStatus): string {
    if (status === 'DONE') return 'border-l-4 border-l-emerald-500';
    if (status === 'IN_PROGRESS') return 'border-l-4 border-l-blue-500';
    return 'border-l-4 border-l-indigo-400';
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen">
        <Navbar />
        <main className="mx-auto max-w-5xl space-y-5 px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold text-slate-900">Tasks</h1>
              <p className="text-sm text-slate-600">
                {user?.role === 'ADMIN'
                  ? 'Viewing all tasks across the platform.'
                  : 'Viewing and managing tasks you created.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setIsCreateOpen(true);
              }}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-indigo-200 hover:bg-indigo-700"
            >
              + New Task
            </button>
          </div>

          {feedback && (
            <div className="flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
              <span>{feedback}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-xs font-medium underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {/* Search, Filter & Sort Controls */}
          <section className="rounded-xl border border-indigo-100 bg-white/95 p-4 shadow-sm">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title or description..."
                aria-label="Search tasks"
                className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 lg:col-span-2"
              />

              <select
                value={statusFilter}
                onChange={(e) => {
                  const nextStatus = e.target.value as TaskStatus | '';
                  setStatusFilter(nextStatus);
                  setPage(1);
                  trackTaskFilterChange({ status: nextStatus });
                }}
                aria-label="Filter by status"
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                <option value="">All Statuses</option>
                <option value="TODO">To Do</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="DONE">Done</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => {
                  const nextPriority = e.target.value as TaskPriority | '';
                  setPriorityFilter(nextPriority);
                  setPage(1);
                  trackTaskFilterChange({ priority: nextPriority });
                }}
                aria-label="Filter by priority"
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                <option value="">All Priorities</option>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>

              <div className="flex gap-2">
                <select
                  value={`${sortBy}:${sortOrder}`}
                  onChange={(e) => {
                    const [field, order] = e.target.value.split(':') as [
                      TaskSortField,
                      SortOrder,
                    ];
                    setSortBy(field);
                    setSortOrder(order);
                    setPage(1);
                    trackTaskFilterChange({ sortBy: field, sortOrder: order });
                  }}
                  aria-label="Sort tasks"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="createdAt:desc">Newest first</option>
                  <option value="createdAt:asc">Oldest first</option>
                  <option value="updatedAt:desc">Recently updated</option>
                  <option value="priority:desc">Priority (Z-A)</option>
                  <option value="title:asc">Title (A-Z)</option>
                  <option value="title:desc">Title (Z-A)</option>
                </select>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="shrink-0 rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Reset
                </button>
              </div>
            </div>
          </section>

          {/* Task List */}
          {isLoading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
              Loading tasks...
            </div>
          ) : tasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-medium text-slate-800">
                No tasks found
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try adjusting your filters or create a new task.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => (
                <article
                  key={task.id}
                  className={`rounded-xl border border-slate-200 ${getTaskAccentClass(task.status)} bg-white/95 p-5 shadow-sm transition hover:border-indigo-200 hover:shadow-md`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/tasks/${task.id}`}
                          className="text-base font-semibold text-slate-900 hover:text-indigo-700 hover:underline"
                        >
                          {task.title}
                        </Link>
                        <TaskStatusBadge status={task.status} />
                        <TaskPriorityBadge priority={task.priority} />
                      </div>

                      {task.description && (
                        <p className="line-clamp-2 text-sm text-slate-600">
                          {task.description}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-slate-500">
                        <span>By {task.creator.name}</span>
                        <span>
                          Created{' '}
                          {new Date(task.createdAt).toLocaleDateString()}
                        </span>
                        <span>{task._count?.comments ?? 0} comments</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 border-t border-slate-100 pt-2.5 sm:border-t-0 sm:pt-0">
                      <Link
                        href={`/tasks/${task.id}`}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        View
                      </Link>
                      {canManageTask(task) && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setFeedback(null);
                              setEditingTask(task);
                            }}
                            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFeedback(null);
                              setDeletingTask(task);
                            }}
                            className="rounded-md border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-white/95 px-4 py-3 text-sm text-slate-600 shadow-sm">
            <div className="flex items-center gap-2">
              <span>
                Total: <strong className="text-slate-900">{meta.total}</strong>
              </span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                aria-label="Items per page"
                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value={5}>5 / page</option>
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs">
                Page {meta.page} of {Math.max(1, meta.totalPages)}
              </span>
              <button
                type="button"
                disabled={page >= meta.totalPages || isLoading}
                onClick={() => setPage((prev) => prev + 1)}
                className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </main>
      </div>

      {isCreateOpen && (
        <TaskFormModal
          onClose={() => setIsCreateOpen(false)}
          onSubmit={handleCreate}
        />
      )}

      {editingTask && (
        <TaskFormModal
          initialTask={editingTask}
          onClose={() => setEditingTask(null)}
          onSubmit={handleUpdate}
        />
      )}

      {deletingTask && (
        <DeleteConfirmModal
          title={deletingTask.title}
          isDeleting={isDeleting}
          onCancel={() => setDeletingTask(null)}
          onConfirm={handleDelete}
        />
      )}
    </ProtectedRoute>
  );
}