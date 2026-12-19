'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
      router.replace('/login');
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/dashboard"
            className="text-base font-semibold text-slate-900"
          >
            Task Manager
          </Link>
          <nav className="flex items-center gap-4 text-sm text-slate-600">
            <Link
              href="/dashboard"
              className={
                pathname === '/dashboard'
                  ? 'font-medium text-slate-900'
                  : 'hover:text-slate-900'
              }
            >
              Dashboard
            </Link>
            <Link
              href="/tasks"
              className={
                pathname.startsWith('/tasks')
                  ? 'font-medium text-slate-900'
                  : 'hover:text-slate-900'
              }
            >
              Tasks
            </Link>
            {user?.role === 'ADMIN' && (
              <Link
                href="/events"
                className={
                  pathname.startsWith('/events')
                    ? 'font-medium text-slate-900'
                    : 'hover:text-slate-900'
                }
              >
                Event Logs
              </Link>
            )}
          </nav>
        </div>

        {user && (
          <div className="flex items-center gap-3">
            <div className="text-right text-sm">
              <p className="font-medium text-slate-900">{user.name}</p>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                user.role === 'ADMIN'
                  ? 'bg-purple-100 text-purple-800'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {user.role}
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={isLoggingOut}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {isLoggingOut ? 'Signing out...' : 'Logout'}
            </button>
          </div>
        )}
      </div>
    </header>
  );
}