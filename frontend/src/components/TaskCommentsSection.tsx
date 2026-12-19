'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';
import type { CommentSortField, TaskComment } from '@/types/comment';
import type { PaginationMeta, SortOrder } from '@/types/task';
import {
  createTaskComment,
  deleteTaskComment,
  getTaskComments,
  updateTaskComment,
} from '@/lib/comment-api';

interface AuthorOption {
  id: string;
  name: string;
}

interface TaskCommentsSectionProps {
  taskId: string;
  taskCreator: AuthorOption;
}

export function TaskCommentsSection({
  taskId,
  taskCreator,
}: TaskCommentsSectionProps) {
  const { user } = useAuth();

  const [comments, setComments] = useState<TaskComment[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 5,
    total: 0,
    totalPages: 0,
  });

  const [authorMap, setAuthorMap] = useState<Record<string, string>>(() => ({
    [taskCreator.id]: taskCreator.name,
    ...(user ? { [user.id]: user.name } : {}),
  }));

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [authorFilter, setAuthorFilter] = useState('');
  const [sortBy, setSortBy] = useState<CommentSortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);

  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [listError, setListError] = useState<string | null>(null);

  const [content, setContent] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [isUpdatingComment, setIsUpdatingComment] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeletingComment, setIsDeletingComment] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      if (next !== debouncedSearch) {
        setDebouncedSearch(next);
        setPage(1);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  const queryKey = user
    ? JSON.stringify({
        taskId,
        userId: user.id,
        page,
        limit,
        debouncedSearch,
        authorFilter,
        sortBy,
        sortOrder,
        reloadKey,
      })
    : null;

  const isLoading = Boolean(queryKey) && loadedKey !== queryKey;

  useEffect(() => {
    if (!queryKey) return;
    let active = true;

    getTaskComments(taskId, {
      page,
      limit,
      search: debouncedSearch,
      userId: authorFilter || undefined,
      sortBy,
      sortOrder,
    })
      .then((response) => {
        if (!active) return;
        setComments(response.data);
        setMeta(response.meta);
        setListError(null);

        if (response.data.length > 0) {
          setAuthorMap((prev) => {
            const next = { ...prev };
            for (const item of response.data) {
              next[item.user.id] = item.user.name;
            }
            return next;
          });
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setListError(
          err instanceof ApiError
            ? err.message
            : 'Failed to load comments. Please try again.',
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
    taskId,
    page,
    limit,
    debouncedSearch,
    authorFilter,
    sortBy,
    sortOrder,
  ]);

  async function handleCreateComment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFeedback(null);

    const trimmed = content.trim();
    if (!trimmed) {
      setFormError('Comment content cannot be empty.');
      return;
    }
    if (trimmed.length > 1000) {
      setFormError('Comment cannot exceed 1000 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { comment } = await createTaskComment(taskId, { content: trimmed });
      setContent('');
      setFeedback('Comment posted successfully.');
      setAuthorMap((prev) => ({
        ...prev,
        [comment.user.id]: comment.user.name,
      }));
      setPage(1);
      setReloadKey((prev) => prev + 1);
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : 'Failed to post comment. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleResetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setAuthorFilter('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  }

  function canManageComment(comment: TaskComment): boolean {
    if (!user) return false;
    return user.role === 'ADMIN' || user.id === comment.userId;
  }

  async function handleSaveEdit(commentId: string) {
    const trimmed = editingContent.trim();
    if (!trimmed) {
      setListError('Comment content cannot be empty.');
      return;
    }
    if (trimmed.length > 1000) {
      setListError('Comment cannot exceed 1000 characters.');
      return;
    }

    setIsUpdatingComment(true);
    setListError(null);
    setFeedback(null);
    try {
      await updateTaskComment(commentId, { content: trimmed });
      setEditingCommentId(null);
      setEditingContent('');
      setFeedback('Comment updated successfully.');
      setReloadKey((prev) => prev + 1);
    } catch (err) {
      setListError(
        err instanceof ApiError ? err.message : 'Failed to update comment.',
      );
    } finally {
      setIsUpdatingComment(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    setIsDeletingComment(true);
    setListError(null);
    setFeedback(null);
    try {
      await deleteTaskComment(commentId);
      setConfirmDeleteId(null);
      setFeedback('Comment deleted successfully.');
      if (comments.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        setReloadKey((prev) => prev + 1);
      }
    } catch (err) {
      setConfirmDeleteId(null);
      setListError(
        err instanceof ApiError ? err.message : 'Failed to delete comment.',
      );
    } finally {
      setIsDeletingComment(false);
    }
  }

  const authorOptions = Object.entries(authorMap).map(([id, name]) => ({
    id,
    name,
  }));

  return (
    <section className="space-y-5 rounded-xl border border-indigo-100 bg-white/95 p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">
          Comments ({meta.total})
        </h2>
      </div>

      {/* Add Comment Form */}
      <form
        onSubmit={(e) => void handleCreateComment(e)}
        className="space-y-3"
      >
        <div>
          <label
            htmlFor="comment-content"
            className="block text-sm font-medium text-slate-700"
          >
            Add a comment
          </label>
          <textarea
            id="comment-content"
            rows={3}
            maxLength={1000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write a progress update or note..."
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {formError}
          </div>
        )}

        {feedback && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {feedback}
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            {content.trim().length}/1000
          </span>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-indigo-200 hover:bg-indigo-700 disabled:opacity-50"
          >
            {isSubmitting && <Spinner size="sm" />}
            <span>{isSubmitting ? 'Posting...' : 'Post Comment'}</span>
          </button>
        </div>
      </form>

      {/* Search, Author Filter & Sort Controls */}
      <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search comments..."
          aria-label="Search comments"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        />

        <select
          value={authorFilter}
          onChange={(e) => {
            setAuthorFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter comments by author"
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        >
          <option value="">All Authors</option>
          {authorOptions.map((author) => (
            <option key={author.id} value={author.id}>
              {author.name}
            </option>
          ))}
        </select>

        <select
          value={`${sortBy}:${sortOrder}`}
          onChange={(e) => {
            const [field, order] = e.target.value.split(':') as [
              CommentSortField,
              SortOrder,
            ];
            setSortBy(field);
            setSortOrder(order);
            setPage(1);
          }}
          aria-label="Sort comments"
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        >
          <option value="createdAt:desc">Newest first</option>
          <option value="createdAt:asc">Oldest first</option>
          <option value="updatedAt:desc">Recently updated</option>
        </select>

        <button
          type="button"
          onClick={handleResetFilters}
          className="rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Reset Filters
        </button>
      </div>

      {/* Comment List */}
      {listError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {listError}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center gap-2.5 py-6 text-sm text-slate-500">
          <Spinner size="sm" className="text-indigo-600" />
          <span>Loading comments...</span>
        </div>
      ) : comments.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center">
          <p className="text-sm font-medium text-slate-700">No comments yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Be the first to comment or adjust your search/author filter.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {comments.map((comment) => {
            const isEditingThis = editingCommentId === comment.id;
            const isConfirmingDelete = confirmDeleteId === comment.id;

            return (
              <li
                key={comment.id}
                className="rounded-lg border border-indigo-100 bg-indigo-50/35 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-semibold text-indigo-700">
                      {comment.user.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {comment.user.name}
                    </span>
                    <span className="rounded bg-indigo-100/80 px-1.5 py-0.5 text-[10px] font-medium text-indigo-800">
                      {comment.user.role}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <time dateTime={comment.createdAt}>
                      {new Date(comment.createdAt).toLocaleString()}
                    </time>
                    {canManageComment(comment) && !isEditingThis && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setListError(null);
                            setFeedback(null);
                            setConfirmDeleteId(null);
                            setEditingCommentId(comment.id);
                            setEditingContent(comment.content);
                          }}
                          className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        {isConfirmingDelete ? (
                          <>
                            <button
                              type="button"
                              disabled={isDeletingComment}
                              onClick={() =>
                                void handleDeleteComment(comment.id)
                              }
                              className="inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              {isDeletingComment && <Spinner size="xs" />}
                              <span>
                                {isDeletingComment ? 'Deleting...' : 'Confirm'}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={isDeletingComment}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(comment.id)}
                            className="rounded border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {isEditingThis ? (
                  <div className="mt-3 space-y-2">
                    <textarea
                      aria-label="Edit comment content"
                      rows={2}
                      maxLength={1000}
                      value={editingContent}
                      onChange={(e) => setEditingContent(e.target.value)}
                      className="w-full rounded-md border border-indigo-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={isUpdatingComment}
                        onClick={() => {
                          setEditingCommentId(null);
                          setEditingContent('');
                        }}
                        className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isUpdatingComment}
                        onClick={() => void handleSaveEdit(comment.id)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {isUpdatingComment && <Spinner size="xs" />}
                        <span>{isUpdatingComment ? 'Saving...' : 'Save'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">
                    {comment.content}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span>Total: {meta.total}</span>
          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            aria-label="Comments per page"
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
            className="rounded-md border border-slate-300 px-3 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
          >
            Previous
          </button>
          <span>
            Page {meta.page} of {Math.max(1, meta.totalPages)}
          </span>
          <button
            type="button"
            disabled={page >= meta.totalPages || isLoading}
            onClick={() => setPage((prev) => prev + 1)}
            className="rounded-md border border-slate-300 px-3 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}