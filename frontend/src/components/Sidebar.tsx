'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Sprout, HeartPulse, Users, UserRound, Compass, ShoppingBag, Droplets, NotebookPen, Bot, Sun, Cross, Sparkles, Trophy, Settings, Flame } from 'lucide-react';
import { isAppShellRoute } from '@/lib/routePolicy';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { authFetch } from '@/lib/api';
import styles from './Sidebar.module.css';

export default function Sidebar() {
  const pathname = usePathname().replace(/\/+$/, '') || '/';
  const { t, language } = useLanguage();
  const [hash, setHash] = useState('');
  const [rewards, setRewards] = useState({ streak_days: 0, coins: 0 });
  const inApp = isAppShellRoute(pathname);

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
    return () => window.removeEventListener('pnapana:rewards', refresh);
  }, [inApp]);

  if (!inApp) return null;
  const gardenActive = pathname === '/plant' || (pathname === '/dashboard' && ['#garden', '#collection'].includes(hash));
  const links = [
    { href: '/dashboard', label: t('nav.today'), icon: Home, active: pathname === '/dashboard' && !gardenActive },
    { href: '/dashboard#garden', label: t('nav.myGarden'), icon: Sprout, active: gardenActive },
    { href: '/plant-doctor', label: t('nav.plantDoctor'), icon: HeartPulse, active: pathname === '/plant-doctor' },
    { href: '/community', label: t('nav.community'), icon: Users, active: pathname === '/community' },
    { href: '/shop', label: t('nav.shop'), icon: ShoppingBag, active: false },
    { href: '/explore', label: t('nav.explore'), icon: Compass, active: pathname === '/explore' },
  ];

  const hi = language === 'hi';
  // The desktop rail has room for the tools that mobile reaches through the profile page.
  const tools = [
    { href: '/care', label: t('nav.care'), icon: Droplets },
    { href: '/journal', label: hi ? 'ग्रोथ जर्नल' : 'Journal', icon: NotebookPen },
    { href: '/garden-manager', label: hi ? 'प्लांट मैनेजर' : 'Plant Manager', icon: Bot },
    { href: '/space', label: hi ? 'जगह के लिए पौधे' : 'Plants for your space', icon: Sun },
    { href: '/remedies', label: hi ? 'घरेलू उपाय' : 'Remedies', icon: Cross },
    { href: '/rituals', label: t('nav.rituals'), icon: Sparkles },
    { href: '/rewards', label: hi ? 'इनाम' : 'Rewards', icon: Trophy },
    { href: '/settings', label: hi ? 'सेटिंग्स' : 'Settings', icon: Settings },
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
          <span className={styles.brandMark}><img src="/brand/pnapana-mark.png" alt="" /></span>
          <span>Pnapana</span>
        </Link>
        <div className={styles.headerActions}>
          <Link href="/rewards" className={styles.streak} aria-label={`${rewards.streak_days} day watering streak`}><Flame size={15} aria-hidden="true" className={styles.flame} /> {rewards.streak_days}</Link>
          <Link href="/rewards" className={styles.coins} aria-label={`${rewards.coins} coins and rewards`}><span className={styles.coinEmblem} aria-hidden="true"><Sprout size={13} strokeWidth={2.2} /></span> {rewards.coins}</Link>
          <Link href="/you" className={`${styles.profile} ${pathname === '/you' ? styles.profileActive : ''}`} aria-label={t('nav.profile')} aria-current={pathname === '/you' ? 'page' : undefined}><UserRound size={23} strokeWidth={1.7} aria-hidden="true" /></Link>
        </div>
      </header>
      <nav className={styles.bottomNav} aria-label="Main navigation">
        <Link href="/dashboard" className={styles.railBrand} onNavigate={event => navigateDashboard('/dashboard', () => event.preventDefault())}>
          <img src="/brand/pnapana-mark.png" alt="" />
          Pnapana
        </Link>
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
        <div className={styles.railTools}>
          {tools.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onNavigate={() => setHash('')} className={`${styles.railItem} ${pathname === href ? styles.active : ''}`} aria-current={pathname === href ? 'page' : undefined}>
              <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
