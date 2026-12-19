'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
      router.replace('/login');
    } finally {
      setIsLoggingOut(false);
    }
  }

  function navLinkClass(isActive: boolean, mobile = false): string {
    const base = mobile
      ? 'block rounded-md px-3 py-2 text-sm'
      : 'whitespace-nowrap rounded-md px-2.5 py-1';
    return isActive
      ? `${base} bg-indigo-50 font-medium text-indigo-700`
      : `${base} text-slate-600 hover:bg-slate-100 hover:text-slate-900`;
  }

  return (
    <header className="sticky top-0 z-30 border-b border-indigo-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/dashboard"
            onClick={() => setIsMobileMenuOpen(false)}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap text-base font-bold text-slate-900"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-bold text-white shadow-sm">
              TM
            </span>
            <span>Task Manager</span>
          </Link>
          <nav className="hidden items-center gap-2 text-sm md:flex">
            <Link
              href="/dashboard"
              className={navLinkClass(pathname === '/dashboard')}
            >
              Dashboard
            </Link>
            <Link
              href="/tasks"
              className={navLinkClass(pathname.startsWith('/tasks'))}
            >
              Tasks
            </Link>
            {user?.role === 'ADMIN' && (
              <Link
                href="/events"
                className={navLinkClass(pathname.startsWith('/events'))}
              >
                Event Logs
              </Link>
            )}
          </nav>
        </div>

        {user && (
          <>
            <div className="hidden items-center gap-3 md:flex">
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
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {isLoggingOut && <Spinner size="xs" />}
                <span>{isLoggingOut ? 'Signing out...' : 'Logout'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={isMobileMenuOpen}
              className="inline-flex items-center justify-center rounded-md border border-indigo-100 bg-white p-2 text-slate-700 hover:bg-indigo-50 md:hidden"
            >
              {isMobileMenuOpen ? (
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              ) : (
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                </svg>
              )}
            </button>
          </>
        )}
      </div>

      {user && isMobileMenuOpen && (
        <div className="border-t border-indigo-100 bg-white px-4 py-3 shadow-sm md:hidden">
          <nav className="space-y-1">
            <Link
              href="/dashboard"
              onClick={() => setIsMobileMenuOpen(false)}
              className={navLinkClass(pathname === '/dashboard', true)}
            >
              Dashboard
            </Link>
            <Link
              href="/tasks"
              onClick={() => setIsMobileMenuOpen(false)}
              className={navLinkClass(pathname.startsWith('/tasks'), true)}
            >
              Tasks
            </Link>
            {user.role === 'ADMIN' && (
              <Link
                href="/events"
                onClick={() => setIsMobileMenuOpen(false)}
                className={navLinkClass(pathname.startsWith('/events'), true)}
              >
                Event Logs
              </Link>
            )}
          </nav>

          <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-medium text-slate-900">
                  {user.name}
                </p>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    user.role === 'ADMIN'
                      ? 'bg-purple-100 text-purple-800'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {user.role}
                </span>
              </div>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={isLoggingOut}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {isLoggingOut && <Spinner size="xs" />}
              <span>{isLoggingOut ? 'Signing out...' : 'Logout'}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}