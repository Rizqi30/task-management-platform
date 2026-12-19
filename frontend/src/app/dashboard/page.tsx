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
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h1 className="text-xl font-semibold text-slate-900">
              Welcome, {user?.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Authenticated via HttpOnly JWT cookie. Your active role is{' '}
              <span className="font-semibold text-slate-900">{user?.role}</span>.
            </p>
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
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
                  <dd className="font-medium text-slate-800">{user?.role}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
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
                  className="inline-flex rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                >
                  Open Task Board
                </Link>
                {user?.role === 'ADMIN' && (
                  <Link
                    href="/events"
                    className="inline-flex rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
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