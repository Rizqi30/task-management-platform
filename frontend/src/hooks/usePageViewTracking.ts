'use client';

import { useEffect, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { trackFrontendEvent } from '@/lib/events-api';

export function usePageViewTracking(path: string | null) {
  const { user } = useAuth();
  const trackedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!user || !path) return;
    const key = `${user.id}:${path}`;
    if (trackedKeyRef.current === key) {
      return;
    }

    trackedKeyRef.current = key;
    void trackFrontendEvent('page.viewed', { path });
  }, [user, path]);
}