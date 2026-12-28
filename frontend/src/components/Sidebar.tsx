'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Brand from './Brand';
import MarketingNav from './MarketingNav';
import { useShopSession } from '@/lib/hooks/useShopSession';
import { ShoppingBag, Home, Sprout, HeartPulse, Users, UserRound, Compass, Search, Sparkles, Bell, X } from 'lucide-react';
import { CART_EVENT, cartCount } from '@/lib/shop';
import { isAppShellRoute } from '@/lib/routePolicy';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { authFetch } from '@/lib/api';
import styles from './Sidebar.module.css';

export default function Sidebar() {
  const pathname = usePathname().replace(/\/+$/, '') || '/';
  const { t, language } = useLanguage();
  const shop = pathname === '/shop';
  const signed = useShopSession();
  const [hash, setHash] = useState('');
  const [rewards, setRewards] = useState({ streak_days: 0, coins: 0 });
  const [cart, setCart] = useState(0);
  const [alerts, setAlerts] = useState(0);
  const [searching, setSearching] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const inApp = isAppShellRoute(pathname) || (shop && signed);

  useEffect(() => {
    document.body.classList.toggle('has-sidebar', inApp);
    const syncHash = () => setHash(window.location.hash);
    syncHash();
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('popstate', syncHash);
    return () => {
      document.body.classList.remove('has-sidebar');
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('popstate', syncHash);
    };
  }, [pathname, inApp]);

  useEffect(() => {
    if (!inApp || !localStorage.getItem('user')) return;
    const refresh = () => authFetch('get_gamification.php').then(r => r.json()).then(data => {
      if (data.status === 'success') setRewards(data);
    }).catch(() => {});
    refresh();
    window.addEventListener('pnapana:rewards', refresh);
    authFetch('get_notifications.php').then(r => r.json()).then(data => {
      if (data.status === 'success') setAlerts((data.notifications?.length || 0) + (data.care_reminders?.length || 0));
    }).catch(() => {});
    return () => window.removeEventListener('pnapana:rewards', refresh);
  }, [inApp]);

  // The cart badge mirrors the shop basket, including items added from AI or Plant Doctor.
  useEffect(() => {
    const sync = () => setCart(cartCount());
    sync();
    window.addEventListener(CART_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CART_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (searching) searchRef.current?.focus();
  }, [searching]);

  if (shop && !signed) return <div className={styles.guestHeader}><MarketingNav /></div>;
  if (!inApp) return null;
  const gardenActive = pathname === '/plant' || (pathname === '/dashboard' && ['#garden', '#collection'].includes(hash));
  const links = [
    { href: '/dashboard', label: t('nav.today'), icon: Home, active: pathname === '/dashboard' && !gardenActive },
    { href: '/dashboard#garden', label: t('nav.myGarden'), icon: Sprout, active: gardenActive },
    { href: '/plant-doctor', label: t('nav.plantDoctor'), icon: HeartPulse, active: pathname === '/plant-doctor' },
    { href: '/community', label: t('nav.community'), icon: Users, active: pathname === '/community' },
    { href: '/explore', label: t('nav.explore'), icon: Compass, active: pathname === '/explore' },
  ];

  // Today and My Garden share the dashboard. Handle same-page tab changes
  // explicitly so selecting an already-open tab still scrolls to its section.
  const navigateDashboard = (href: string, preventDefault: () => void) => {
    const targetHash = href.includes('#') ? '#' + href.split('#')[1] : '';
    setHash(targetHash);
    if (pathname !== '/dashboard') return;
    preventDefault();
    if (window.location.hash !== targetHash || window.location.search) {
      window.history.pushState(null, '', `/dashboard/${targetHash}`);
    }
    if (targetHash) document.getElementById(targetHash.slice(1))?.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <>
      <header className={styles.topbar}>
        <Link href="/dashboard" className={styles.brand} aria-label="Pnapana home" onNavigate={event => navigateDashboard('/dashboard', () => event.preventDefault())}>
          <Brand />
        </Link>
        <div className={styles.headerActions}>
          <button type="button" className={styles.iconButton} aria-label="Search" aria-expanded={searching} onClick={() => setSearching(!searching)}>
            {searching ? <X size={19} /> : <Search size={19} />}
          </button>
          <Link href="/garden-manager" className={`${styles.iconButton} ${styles.ai}`} aria-label="Garden AI assistant" aria-current={pathname === '/garden-manager' ? 'page' : undefined}>
            <Sparkles size={18} /><span>AI</span>
          </Link>
          <Link href="/care" className={styles.iconButton} aria-label={alerts ? `${alerts} care notifications` : 'Notifications'}>
            <Bell size={19} />{alerts > 0 && <b className={styles.badge}>{alerts > 9 ? '9+' : alerts}</b>}
          </Link>
          <Link href="/shop/" className={styles.shop} aria-current={shop ? 'page' : undefined} aria-label={cart ? `Garden shop, ${cart} items in cart` : 'Garden shop'}>
            <ShoppingBag size={18} /><span>{language === 'hi' ? 'दुकान' : 'Shop'}</span>{cart > 0 && <b className={styles.badge}>{cart > 99 ? '99+' : cart}</b>}
          </Link>
          <Link href="/rewards" className={styles.streak} aria-label={`${rewards.streak_days} day watering streak`}><span className={styles.flameEmoji} aria-hidden="true">🔥</span> {rewards.streak_days}</Link>
          <Link href="/rewards" className={styles.coins} aria-label={`${rewards.coins} coins and rewards`}><span className={styles.coinEmblem} aria-hidden="true"><Sprout size={13} strokeWidth={2.2} /></span> {rewards.coins}</Link>
          <Link href="/you" className={`${styles.profile} ${pathname === '/you' ? styles.profileActive : ''}`} aria-label={t('nav.profile')} aria-current={pathname === '/you' ? 'page' : undefined}><UserRound size={23} strokeWidth={1.7} aria-hidden="true" /></Link>
        </div>
      </header>
      {searching && (
        <form
          className={styles.searchPanel}
          role="search"
          onSubmit={event => {
            event.preventDefault();
            const q = searchRef.current?.value.trim() || '';
            setSearching(false);
            router.push(q ? `/shop/?q=${encodeURIComponent(q)}` : '/shop/?focus=search');
          }}
        >
          <Search size={18} aria-hidden="true" />
          <input ref={searchRef} type="search" maxLength={90} placeholder="Search garden supplies, e.g. neem oil, pots, moisture meter" aria-label="Search garden supplies" onKeyDown={event => { if (event.key === 'Escape') setSearching(false); }} />
          <button type="submit">Search</button>
        </form>
      )}
      <nav className={styles.bottomNav} aria-label="Main navigation">
        <div className={styles.navLinks}>
          {links.map(({ href, label, icon: Icon, active }) => (
            <Link
              key={href}
              href={href}
              onNavigate={event => {
                if (href.startsWith('/dashboard')) navigateDashboard(href, () => event.preventDefault());
                else setHash('');
              }}
              className={`${styles.navItem} ${active ? styles.active : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <span className={styles.icon}><Icon size={23} strokeWidth={active ? 2 : 1.7} aria-hidden="true" /></span>
              <span className={styles.label}>{label}</span>
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
