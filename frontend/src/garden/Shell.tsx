'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Dialogs from './dialogs';
import Grove, { Island } from './Grove';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { Icon, type IconName } from './icons';
import { streakOf, whoName } from './logic';
import { useGarden } from './store';
import { Btn, initials, useWords } from './ui';

const HIDDEN = ['/admin', '/login', '/forgot-password', '/reset-password'];
const NAV: [string, string, IconName][] = [['/', 'Today', 'House'], ['/my-plants', 'My Garden', 'Sprout'], ['/plant-doctor', 'Plant Doctor', 'HeartPulse'], ['/community', 'Community', 'People'], ['/shop', 'Shop', 'Bag']];

/** Header, mobile bar, dialogs, Grove and messages around every page except sign-in and admin. */
export default function Shell() {
  const pathname = usePathname().replace(/\/+$/, '') || '/';
  const { S, account, ready, prefs, open, setGrove, toast, t } = useGarden();
  const { count } = useWords();
  const { language, setLanguage } = useLanguage();
  const [scrolled, setScrolled] = useState(false);
  const overScene = pathname === '/' || pathname === '/dashboard';
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 24);
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);
  const visible = !HIDDEN.some(p => pathname === p || pathname.startsWith(p + '/'));
  useEffect(() => {
    document.body.classList.toggle('has-sidebar', visible);
    return () => document.body.classList.remove('has-sidebar');
  }, [visible]);
  if (!visible) return null;
  const home = account ? '/dashboard' : '/';
  const links = NAV.map(([path, label, icon]) => {
    const href = path === '/' ? home : path;
    const active = path === '/' ? pathname === '/' || pathname === '/dashboard' : pathname === path || (path === '/my-plants' && ['/plant', '/explore', '/space'].includes(pathname)) || (path === '/plant-doctor' && pathname === '/ai-doctor');
    return <Link key={path} href={href} className={`navItem${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}><Icon name={icon} size={19} /><span>{t(label)}</span></Link>;
  });
  return <>
    <div className={`pg pgBar${overScene ? ' onScene' : ''}${overScene && !scrolled ? ' clear' : ''}`}><a className="skip" href="#content">{t('Skip to content')}</a>
      <header id="bar"><div className="wrap topbar"><Link className="brand" href={home}>Pnapana</Link><nav className="desk" aria-label={t('Main')}>{links}</nav>
        <div className="utilities"><button type="button" className="lang" lang={language === 'hi' ? 'en' : 'hi'} onClick={() => setLanguage(language === 'hi' ? 'en' : 'hi')}>{language === 'hi' ? 'English' : 'हिन्दी'}</button>{ready && prefs.mode !== 'off' && <><Btn className="counter flame" icon="Flame" aria-label={`${t('Care streak')}, ${count(streakOf(S), 'day')}`} onClick={() => setGrove('streak')}>{streakOf(S)}</Btn><Btn className="counter coin" icon="Coin" aria-label={t('{n} points', { n: S.points })} onClick={() => setGrove('rewards')}>{S.points}</Btn></>}
          <button type="button" className="avatar" aria-label={t('Profile and settings')} onClick={() => open('account')}>{ready && account ? initials(whoName(S)) : <Icon name="CircleUserRound" size={22} />}</button></div></div></header></div>
    <div className="pg pgOver"><nav id="mobile" aria-label={t('Main')}>{links}</nav>{pathname.startsWith('/shop') ? null : <Island />}<Grove /><Dialogs />
      <div id="toast" role="status" className={toast ? 'show' : ''}>{toast && <><Icon name="CircleCheck" size={19} /><span>{t(toast.text)}</span>{toast.undo && <Btn className="text" onClick={toast.undo}>{t('Undo')}</Btn>}</>}</div></div>
  </>;
}
