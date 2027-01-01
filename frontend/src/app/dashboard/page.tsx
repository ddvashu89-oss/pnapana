'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Today } from '@/garden/Pages';

/** Today for signed-in people. Visitors see the sample garden on the home page instead. */
export default function Dashboard() {
  const router = useRouter();
  useEffect(() => { if (!localStorage.getItem('user')) router.replace('/login'); }, [router]);
  return <Today />;
}
