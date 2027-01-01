'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, Flame, Flower2, House, Menu, Sprout, UserRound, X } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { authFetch } from '@/lib/api';
import styles from './Sidebar.module.css';

const HIDDEN = ['/admin', '/login', '/forgot-password', '/reset-password'];

export default function Sidebar() {
  const pathname = usePathname().replace(/\/+$/, '') || '/';
  const { language, setLanguage } = useLanguage();
  const [signedIn, setSignedIn] = useState(false);
  const [more, setMore] = useState(false);
  const [streak, setStreak] = useState(0);
  const visible = !HIDDEN.some(p => pathname === p || pathname.startsWith(p + '/'));
  const hi = language === 'hi';
  const tr = (en: string, hindi: string) => (hi ? hindi : en);

  useEffect(() => {
    setMore(false);
    setSignedIn(!!localStorage.getItem('user'));
    document.body.classList.toggle('has-sidebar', visible);
    return () => document.body.classList.remove('has-sidebar');
  }, [pathname, visible]);

  useEffect(() => {
    if (!visible || !signedIn) return;
    const refresh = () => authFetch('get_gamification.php').then(r => r.json()).then(data => {
      if (data.status === 'success') setStreak(data.streak_days || 0);
    }).catch(() => {});
    refresh();
    window.addEventListener('pnapana:rewards', refresh);
    return () => window.removeEventListener('pnapana:rewards', refresh);
  }, [visible, signedIn]);

  if (!visible) return null;

  const home = signedIn ? '/dashboard' : '/';
  const tabs = [
    { href: home, label: tr('Today', 'आज'), icon: House, active: pathname === home },
    { href: '/my-plants', label: tr('My plants', 'मेरे पौधे'), icon: Sprout, active: pathname === '/my-plants' || pathname === '/plant' },
    { href: '/pause', label: tr('Pause', 'सुकून'), icon: Flower2, active: pathname === '/pause' },
    { href: '/journal', label: tr('Journal', 'डायरी'), icon: BookOpen, active: pathname === '/journal' },
  ];
  const everyone: [string, string][] = [
    ['/shop', tr('Shop', 'दुकान')],
    ['/care-guide', tr('Care guide', 'देखभाल गाइड')],
    ['/about', tr('About', 'हमारे बारे में')],
    ['/contact', tr('Contact', 'संपर्क')],
  ];
  const members: [string, string][] = [
    ['/plant-doctor', tr('Plant Doctor', 'प्लांट डॉक्टर')],
    ['/community', tr('Community', 'समुदाय')],
    ['/explore', tr('Explore', 'खोजें')],
    ['/space', tr('Plants for your space', 'जगह के लिए पौधे')],
    ['/care', tr('Care schedule', 'देखभाल')],
    ['/garden-manager', tr('Plant Manager', 'प्लांट मैनेजर')],
    ['/remedies', tr('Remedies', 'घरेलू उपाय')],
    ['/rituals', tr('Rituals', 'दिनचर्या')],
    ['/vacation', tr('Vacation mode', 'छुट्टी मोड')],
    ['/rewards', tr('Rewards', 'इनाम')],
    ['/subscription', tr('Your plan', 'आपका प्लान')],
    ['/settings', tr('Settings', 'सेटिंग्स')],
  ];
  const links = signedIn ? [...members, ...everyone] : everyone;

  return (
    <>
      <header className={styles.topbar}>
        <div className={styles.bar}>
          <Link href={home} className={styles.brand}><img src="/art/mark.webp" alt="" />Pnapana</Link>
          <nav className={styles.tabs} aria-label={tr('Main', 'मुख्य')}>
            {tabs.map(({ href, label, icon: Icon, active }) => (
              <Link key={label} href={href} className={active ? styles.active : ''} aria-current={active ? 'page' : undefined}><Icon size={18} strokeWidth={1.8} aria-hidden="true" />{label}</Link>
            ))}
            <button type="button" className={more ? styles.active : ''} aria-expanded={more} aria-controls="more-menu" onClick={() => setMore(v => !v)}><Menu size={18} strokeWidth={1.8} aria-hidden="true" />{tr('More', 'और')}</button>
          </nav>
          <div className={styles.right}>
            <button type="button" className={styles.lang} onClick={() => setLanguage(hi ? 'en' : 'hi')}>{hi ? 'EN' : 'हिन्दी'}</button>
            {signedIn && streak > 0 && <Link href="/rewards" className={styles.streak} aria-label={`${streak} ${tr('day streak', 'दिन लगातार')}`}><Flame size={16} aria-hidden="true" />{streak}</Link>}
            <Link href={signedIn ? '/you' : '/login'} className={styles.round} aria-label={signedIn ? tr('Profile', 'प्रोफ़ाइल') : tr('Sign in', 'साइन इन')}><UserRound size={20} strokeWidth={1.7} aria-hidden="true" /></Link>
          </div>
        </div>
      </header>
      {more && (
        <div className={styles.scrim} onClick={() => setMore(false)} onKeyDown={e => { if (e.key === 'Escape') setMore(false); }}>
          <div id="more-menu" className={styles.sheet} onClick={e => e.stopPropagation()}>
            <div className={styles.sheetHead}><h2>{tr('More', 'और')}</h2><button type="button" autoFocus className={styles.round} onClick={() => setMore(false)} aria-label={tr('Close', 'बंद करें')}><X size={20} aria-hidden="true" /></button></div>
            <ul>
              {links.map(([href, label]) => <li key={href}><Link href={href} aria-current={pathname === href ? 'page' : undefined} onClick={() => setMore(false)}>{label}</Link></li>)}
              {!signedIn && <li><Link href="/login" onClick={() => setMore(false)}>{tr('Sign in', 'साइन इन')}</Link></li>}
              {!signedIn && <li><Link href="/login?mode=signup" onClick={() => setMore(false)}>{tr('Create account', 'खाता बनाएँ')}</Link></li>}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
