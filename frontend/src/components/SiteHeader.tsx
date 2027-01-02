'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { Icon } from '@/garden/icons';
import styles from './Website.module.css';

/** Menu for people who have not signed in. */
export default function SiteHeader({ pathname }: { pathname: string }) {
  const { language, setLanguage } = useLanguage();
  const hi = language === 'hi';
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 24);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('scroll', check); window.removeEventListener('keydown', key); };
  }, []);
  const links: [string, string][] = [['/#features', hi ? 'खूबियाँ' : 'Features'], ['/care-guide', hi ? 'देखभाल गाइड' : 'Care guide'], ['/shop', hi ? 'दुकान' : 'Shop'], ['/about', hi ? 'हमारे बारे में' : 'About'], ['/contact', hi ? 'संपर्क' : 'Contact']];
  const clear = pathname === '/' && !scrolled && !open;
  return <div className={`${styles.bar}${pathname === '/' ? ` ${styles.over}` : ''}${clear ? ` ${styles.clear}` : ''}`}>
    <a className={styles.skip} href="#content">{hi ? 'सीधे सामग्री पर जाएँ' : 'Skip to content'}</a>
    <header className={styles.wrap}>
      <Link className={styles.brand} href="/" onClick={() => setOpen(false)}>Pnapana</Link>
      <nav id="site-menu" className={`${styles.menu}${open ? ` ${styles.open}` : ''}`} aria-label={hi ? 'मुख्य' : 'Main'}>
        {links.map(([href, label]) => <Link key={href} href={href} aria-current={pathname === href || (href === '/shop' && pathname.startsWith('/shop')) ? 'page' : undefined} onClick={() => setOpen(false)}>{label}</Link>)}
        <Link className={styles.menuSignIn} href="/login" onClick={() => setOpen(false)}>{hi ? 'साइन इन करें' : 'Sign in'}</Link>
      </nav>
      <div className={styles.tools}>
        <button type="button" className={styles.lang} lang={hi ? 'en' : 'hi'} onClick={() => setLanguage(hi ? 'en' : 'hi')}>{hi ? 'English' : 'हिन्दी'}</button>
        <Link className={styles.signIn} href="/login">{hi ? 'साइन इन करें' : 'Sign in'}</Link>
        <Link className={`${styles.button} ${styles.small}`} href="/login?mode=signup">{hi ? 'खाता बनाएँ' : 'Create account'}</Link>
        <button type="button" className={styles.toggle} aria-expanded={open} aria-controls="site-menu" aria-label={open ? (hi ? 'मेन्यू बंद करें' : 'Close menu') : (hi ? 'मेन्यू खोलें' : 'Open menu')} onClick={() => setOpen(v => !v)}>{open ? <Icon name="X" size={24} /> : <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>}</button>
      </div>
    </header>
  </div>;
}
