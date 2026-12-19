'use client';

import { useEffect, useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { LoadingCard, Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { usePageViewTracking } from '@/hooks/usePageViewTracking';
import { ApiError } from '@/lib/api';
import { getEvents } from '@/lib/events-api';
import type { EventLog, EventSource } from '@/types/event';
import type { PaginationMeta, SortOrder } from '@/types/task';

export default function EventsPage() {
  const { user } = useAuth();
  usePageViewTracking(user?.role === 'ADMIN' ? '/events' : null);

  const [events, setEvents] = useState<EventLog[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });

  const [eventNameInput, setEventNameInput] = useState('');
  const [debouncedEventName, setDebouncedEventName] = useState('');
  const [sourceFilter, setSourceFilter] = useState<EventSource | ''>('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = eventNameInput.trim();
      if (next !== debouncedEventName) {
        setDebouncedEventName(next);
        setPage(1);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [eventNameInput, debouncedEventName]);

  const isAdmin = user?.role === 'ADMIN';
  const queryKey =
    user && isAdmin
      ? JSON.stringify({
          userId: user.id,
          page,
          limit,
          debouncedEventName,
          sourceFilter,
          sortOrder,
          reloadKey,
        })
      : null;

  const isLoading = Boolean(queryKey) && loadedKey !== queryKey;

  useEffect(() => {
    if (!queryKey) return;
    let active = true;

    getEvents({
      page,
      limit,
      eventName: debouncedEventName,
      source: sourceFilter,
      sortOrder,
    })
      .then((response) => {
        if (!active) return;
        setEvents(response.data);
        setMeta(response.meta);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Failed to load event logs.',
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
  }, [queryKey, page, limit, debouncedEventName, sourceFilter, sortOrder]);

  return (
    <ProtectedRoute>
      <div className="min-h-screen">
        <Navbar />
        <main className="mx-auto max-w-5xl space-y-5 px-4 py-8 sm:px-6">
          {!isAdmin ? (
            <div
              role="alert"
              className="rounded-xl border border-amber-200 bg-white p-6 text-sm text-amber-800 shadow-sm"
            >
              Access denied. Only ADMIN users can inspect MongoDB event logs.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-semibold text-slate-900">
                    Event Logs
                  </h1>
                  <p className="text-sm text-slate-600">
                    Audit trail stored in MongoDB across backend business events
                    and frontend interaction events.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => setReloadKey((prev) => prev + 1)}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {isLoading && <Spinner size="xs" className="text-indigo-600" />}
                  <span>Refresh</span>
                </button>
              </div>

              <section className="rounded-xl border border-indigo-100 bg-white/95 p-4 shadow-sm">
                <div className="grid gap-3 sm:grid-cols-4">
                  <input
                    type="search"
                    value={eventNameInput}
                    onChange={(e) => setEventNameInput(e.target.value)}
                    placeholder="Filter eventName (e.g. task.created)"
                    aria-label="Filter by event name"
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 sm:col-span-2"
                  />

                  <select
                    value={sourceFilter}
                    onChange={(e) => {
                      setSourceFilter(e.target.value as EventSource | '');
                      setPage(1);
                    }}
                    aria-label="Filter by source"
                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="">All Sources</option>
                    <option value="BACKEND">BACKEND</option>
                    <option value="FRONTEND">FRONTEND</option>
                  </select>

                  <select
                    value={sortOrder}
                    onChange={(e) => {
                      setSortOrder(e.target.value as SortOrder);
                      setPage(1);
                    }}
                    aria-label="Sort by timestamp"
                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="desc">Newest first</option>
                    <option value="asc">Oldest first</option>
                  </select>
                </div>
              </section>

              {error && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              {isLoading ? (
                <LoadingCard label="Loading event logs..." />
              ) : events.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                  No events match your current filters.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-indigo-100 bg-white/95 shadow-sm">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-indigo-50/70 text-xs font-semibold uppercase text-indigo-900">
                      <tr>
                        <th className="px-4 py-3">Timestamp</th>
                        <th className="px-4 py-3">Event</th>
                        <th className="px-4 py-3">Source</th>
                        <th className="px-4 py-3">User ID</th>
                        <th className="px-4 py-3">Properties</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {events.map((evt) => (
                        <tr key={evt._id} className="align-top transition hover:bg-indigo-50/30">
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                            {new Date(evt.createdAt).toLocaleString()}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-slate-900">
                            {evt.eventName}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                evt.source === 'BACKEND'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : 'bg-teal-100 text-teal-800'
                              }`}
                            >
                              {evt.source}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">
                            {evt.userId ?? '-'}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700">
                            {JSON.stringify(evt.properties)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-white/95 px-4 py-3 text-xs text-slate-600 shadow-sm">
                <div className="flex items-center gap-2">
                  <span>Total: {meta.total}</span>
                  <select
                    value={limit}
                    onChange={(e) => {
                      setLimit(Number(e.target.value));
                      setPage(1);
                    }}
                    aria-label="Events per page"
                    className="rounded border border-slate-300 bg-white px-2 py-1"
                  >
                    <option value={10}>10 / page</option>
                    <option value={20}>20 / page</option>
                    <option value={50}>50 / page</option>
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
            </>
          )}
        </main>
      </div>
    </ProtectedRoute>
  );
}