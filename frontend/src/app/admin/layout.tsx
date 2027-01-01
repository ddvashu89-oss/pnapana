'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BookOpen, ChartColumn, CreditCard, Gauge, Globe, LogOut, Mail, Settings, ShoppingBag, Sprout, Users } from 'lucide-react';
import Loader from '@/components/Loader';
import styles from './Admin.module.css';

const NAV = [
  { href: '/admin', label: 'Overview', icon: Gauge },
  { href: '/admin/analytics', label: 'Analytics', icon: ChartColumn },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/plants', label: 'Plants', icon: Sprout },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard },
  { href: '/admin/shop', label: 'Shop', icon: ShoppingBag },
  { href: '/admin/community', label: 'Community', icon: Globe },
  { href: '/admin/messages', label: 'Messages', icon: Mail },
  { href: '/admin/care-guide', label: 'Care Guide', icon: BookOpen },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname().replace(/\/+$/, '') || '/';
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) {
      router.push('/login');
      return;
    }
    const parsedUser = JSON.parse(storedUser);
    if (!parsedUser.is_admin) {
      router.push('/dashboard');
      return;
    }
    setAdminName(parsedUser.name);
    setAuthorized(true);
  }, [router]);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  if (!authorized) {
    return <Loader fullScreen label="Loading..." />;
  }

  return (
    <div className={styles.adminContainer}>
      <div className={styles.mobileTopBar}>
        <Link href="/" className={styles.logo}>
          <img src="/brand/pnapana-mark.png" alt="" width={30} height={30} style={{ borderRadius: '50%', background: 'var(--primary-green)' }} /> Admin
        </Link>
        <button
          className={styles.hamburger}
          onClick={() => setIsMenuOpen(prev => !prev)}
          aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={isMenuOpen}
        >
          <span className={isMenuOpen ? styles.hamburgerLineOpen1 : ''}></span>
          <span className={isMenuOpen ? styles.hamburgerLineOpen2 : ''}></span>
          <span className={isMenuOpen ? styles.hamburgerLineOpen3 : ''}></span>
        </button>
      </div>

      {isMenuOpen && <div className={styles.sidebarOverlay} onClick={() => setIsMenuOpen(false)}></div>}

      <aside className={`${styles.sidebar} ${isMenuOpen ? styles.sidebarOpen : ''}`}>
        <Link href="/" className={styles.logo}>
          <img src="/brand/pnapana-mark.png" alt="" width={30} height={30} style={{ borderRadius: '50%', background: 'var(--primary-green)' }} /> Admin
        </Link>

        <nav className={styles.navMenu} aria-label="Admin">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`${styles.navItem} ${pathname === href ? styles.active : ''}`} aria-current={pathname === href ? 'page' : undefined}>
              <Icon size={18} strokeWidth={1.8} aria-hidden="true" /> {label}
            </Link>
          ))}
        </nav>

        <div className={styles.adminBadge}>Logged in as <strong>{adminName}</strong></div>
        <button className={styles.logoutBtn} onClick={() => router.push('/dashboard')}>
          <LogOut size={18} aria-hidden="true" /> Exit Admin
        </button>
      </aside>

      <main className={styles.mainContent}>
        {children}
      </main>
    </div>
  );
}
