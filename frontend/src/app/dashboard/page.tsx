'use client';

import Link from 'next/link';
import { Navbar } from '@/components/Navbar';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { useAuth } from '@/context/AuthContext';
import { usePageViewTracking } from '@/hooks/usePageViewTracking';

export default function DashboardPage() {
  const { user } = useAuth();
  usePageViewTracking('/dashboard');

  return (
    <ProtectedRoute>
      <div className="min-h-screen">
        <Navbar />
        <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
          <section className="rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 p-6 text-white shadow-md shadow-indigo-200/60">
            <h1 className="text-xl font-semibold">
              Welcome, {user?.name}
            </h1>
            <p className="mt-1 text-sm text-indigo-100">
              Authenticated via HttpOnly JWT cookie. Your active role is{' '}
              <span className="rounded bg-white/20 px-2 py-0.5 font-semibold text-white">
                {user?.role}
              </span>
              .
            </p>
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-indigo-100 border-t-4 border-t-indigo-500 bg-white/95 p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900">
                Account Session
              </h2>
              <dl className="mt-3 space-y-2 text-sm text-slate-600">
                <div className="flex justify-between gap-2">
                  <dt>User ID</dt>
                  <dd className="font-mono text-xs text-slate-800">{user?.id}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Email</dt>
                  <dd className="text-slate-800">{user?.email}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Role</dt>
                  <dd className="font-medium text-indigo-700">{user?.role}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-sky-100 border-t-4 border-t-sky-500 bg-white/95 p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900">
                Workspace Modules
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {user?.role === 'ADMIN'
                  ? 'Manage all platform tasks and inspect MongoDB event logs.'
                  : 'Create, search, filter, and manage your own tasks.'}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href="/tasks"
                  className="inline-flex rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-indigo-200 hover:bg-indigo-700"
                >
                  Open Task Board
                </Link>
                {user?.role === 'ADMIN' && (
                  <Link
                    href="/events"
                    className="inline-flex rounded-md border border-indigo-200 bg-indigo-50/70 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
                  >
                    View Event Logs
                  </Link>
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
    </ProtectedRoute>
  );
}