'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { DeleteConfirmModal } from '@/components/DeleteConfirmModal';
import { Navbar } from '@/components/Navbar';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { LoadingCard, Spinner } from '@/components/Spinner';
import { TaskPriorityBadge, TaskStatusBadge } from '@/components/TaskBadges';
import { TaskCommentsSection } from '@/components/TaskCommentsSection';
import { TaskFormModal } from '@/components/TaskFormModal';
import { useAuth } from '@/context/AuthContext';
import { usePageViewTracking } from '@/hooks/usePageViewTracking';
import { ApiError } from '@/lib/api';
import { trackFrontendEvent } from '@/lib/events-api';
import { deleteTask, getTaskById, updateTask } from '@/lib/tasks-api';
import type { CreateTaskPayload, Task } from '@/types/task';

function TaskDetailContent() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();

  usePageViewTracking(id ? `/tasks/${id}` : null);

  const [task, setTask] = useState<Task | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const trackedTaskViewRef = useRef<string | null>(null);

  const requestKey = user && id ? `${user.id}:${id}` : null;
  const isLoading = Boolean(requestKey) && loadedKey !== requestKey;

  useEffect(() => {
    if (!requestKey || !id) return;
    let active = true;

    getTaskById(id)
      .then((data) => {
        if (!active) return;
        setTask(data.task);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load task detail.',
        );
      })
      .finally(() => {
        if (active) {
          setLoadedKey(requestKey);
        }
      });

    return () => {
      active = false;
    };
  }, [requestKey, id]);

  useEffect(() => {
    if (!user || !task) return;
    const key = `${user.id}:${task.id}`;
    if (trackedTaskViewRef.current === key) {
      return;
    }

    trackedTaskViewRef.current = key;
    void trackFrontendEvent('task.viewed', { taskId: task.id });
  }, [user, task]);

  const canManage =
    Boolean(user && task) &&
    (user?.role === 'ADMIN' || user?.id === task?.createdBy);

  async function handleUpdate(payload: CreateTaskPayload) {
    if (!task) return;
    const data = await updateTask(task.id, payload);
    setTask(data.task);
    setIsEditing(false);
    setFeedback('Task updated successfully.');
  }

  async function handleDelete() {
    if (!task) return;
    setIsDeleting(true);
    try {
      await deleteTask(task.id);
      router.replace('/tasks');
    } catch (err) {
      setIsDeleteOpen(false);
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete task.',
      );
      setIsDeleting(false);
    }
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen">
        <Navbar />
        <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
          <div>
            <Link
              href="/tasks"
              className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
              &larr; Back to Tasks
            </Link>
          </div>

          {feedback && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
              {feedback}
            </div>
          )}

          {isLoading ? (
            <LoadingCard label="Loading task detail..." />
          ) : error ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-white p-6 text-sm text-red-700 shadow-sm"
            >
              {error}
            </div>
          ) : task ? (
            <>
              <section className="rounded-xl border border-indigo-100 border-t-4 border-t-indigo-500 bg-white/95 p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <TaskStatusBadge status={task.status} />
                      <TaskPriorityBadge priority={task.priority} />
                    </div>
                    <h1 className="text-2xl font-semibold text-slate-900">
                      {task.title}
                    </h1>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFeedback(null);
                          setIsEditing(true);
                        }}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsDeleteOpen(true)}
                        className="rounded-md border border-rose-200 px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-50"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                <p className="mt-4 whitespace-pre-wrap text-sm text-slate-700">
                  {task.description || 'No description provided.'}
                </p>

                <dl className="mt-6 grid gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500 sm:grid-cols-3">
                  <div>
                    <dt className="font-medium text-slate-700">Creator</dt>
                    <dd>
                      {task.creator.name} ({task.creator.email})
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium text-slate-700">Created At</dt>
                    <dd>{new Date(task.createdAt).toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-slate-700">Updated At</dt>
                    <dd>{new Date(task.updatedAt).toLocaleString()}</dd>
                  </div>
                </dl>
              </section>

              <TaskCommentsSection
                taskId={task.id}
                taskCreator={{
                  id: task.creator.id,
                  name: task.creator.name,
                }}
              />
            </>
          ) : null}
        </main>
      </div>

      {isEditing && task && (
        <TaskFormModal
          initialTask={task}
          onClose={() => setIsEditing(false)}
          onSubmit={handleUpdate}
        />
      )}

      {isDeleteOpen && task && (
        <DeleteConfirmModal
          title={task.title}
          isDeleting={isDeleting}
          onCancel={() => setIsDeleteOpen(false)}
          onConfirm={handleDelete}
        />
      )}
    </ProtectedRoute>
  );
}

export default function TaskDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-4 text-sm text-slate-600">
          <div className="flex items-center gap-2 rounded-xl border border-indigo-100 bg-white px-5 py-3 shadow-sm">
            <Spinner size="sm" className="text-indigo-600" />
            <span>Loading task...</span>
          </div>
        </div>
      }
    >
      <TaskDetailContent />
    </Suspense>
  );
}