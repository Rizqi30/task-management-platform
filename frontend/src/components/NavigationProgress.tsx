'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Spinner } from './Spinner';

export function NavigationProgress() {
  const pathname = usePathname();
  const [navigatingFromPath, setNavigatingFromPath] = useState<string | null>(
    null,
  );

  const isNavigating = navigatingFromPath === pathname;

  useEffect(() => {
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;

    function handleClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) {
        return;
      }

      const href = anchor.getAttribute('href');
      if (!href || !href.startsWith('/') || href === pathname) {
        return;
      }

      setNavigatingFromPath(pathname);
      clearTimeout(fallbackTimer);
      fallbackTimer = setTimeout(() => {
        setNavigatingFromPath(null);
      }, 5000);
    }

    document.addEventListener('click', handleClick);
    return () => {
      document.removeEventListener('click', handleClick);
      clearTimeout(fallbackTimer);
    };
  }, [pathname]);

  if (!isNavigating) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50">
      <div className="h-0.5 w-full animate-pulse bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500" />
      <div className="fixed right-4 top-16 flex items-center gap-2 rounded-full border border-indigo-100 bg-white/95 px-3 py-1.5 text-xs font-medium text-indigo-700 shadow-md">
        <Spinner size="xs" className="text-indigo-600" />
        <span>Loading page...</span>
      </div>
    </div>
  );
}
