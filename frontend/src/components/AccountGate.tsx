'use client';
import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { isPrivateRoute } from '@/lib/routePolicy';
import { useAccount } from '@/lib/session';

/** Visitors get the website, people with an account get their garden. */
export default function AccountGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const account = useAccount();
  const locked = isPrivateRoute(pathname) && !account;
  const home = pathname === '/' && account === true;
  useEffect(() => {
    if (home) router.replace('/dashboard');
    else if (locked && account === false) router.replace('/login');
  }, [home, locked, account, router]);
  if (locked || home) return <div className="pg"><div className="wrap loading" role="status"><span className="sr">Loading…</span><i /><i /><i /></div></div>;
  return <>{children}</>;
}
