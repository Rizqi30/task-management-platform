'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LoadingCard } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';

export default function HomePage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      router.replace(user ? '/dashboard' : '/login');
    }
  }, [user, isLoading, router]);

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <LoadingCard label="Redirecting..." />
    </main>
  );
}