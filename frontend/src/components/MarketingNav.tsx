'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Brand from './Brand';
import { usePathname } from 'next/navigation';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { ShoppingBag } from 'lucide-react';
import CareGuideLink from './CareGuideLink';
import styles from '@/app/Landing.module.css';

type Labels = {
  explore?: string;
  about?: string;
  careGuide?: string;
  contact?: string;
  signIn?: string;
  getStarted?: string;
  dashboard?: string;
};

const DEFAULT_LABELS: Required<Labels> = {
  explore: 'Explore',
  about: 'About',
  careGuide: 'Care Guide',
  contact: 'Contact',
  signIn: 'Sign In',
  getStarted: 'Get Started',
  dashboard: 'Dashboard',
};

export default function MarketingNav({ labels }: { labels?: Labels }) {
  const shopActive = usePathname().replace(/\/+$/, '') === '/shop';
  const { language } = useLanguage();
  const shopLabel = language === 'hi' ? 'दुकान' : 'Shop';
  const l = { ...DEFAULT_LABELS, ...labels };
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (localStorage.getItem('user')) setIsLoggedIn(true);
  }, []);

  const close = () => setIsOpen(false);

  return (
    <nav className={styles.nav} aria-label="Main navigation" onKeyDown={event => {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
        menuButton.current?.focus();
      }
    }}>
      <Link href="/" className={styles.logo}>
        <Brand />
      </Link>

      <Link href="/shop/" className={styles.mobileShop} aria-current={shopActive ? 'page' : undefined}>
        <ShoppingBag size={17} />{shopLabel}
      </Link>
      <button
        ref={menuButton}
        type="button"
        className={styles.hamburger}
        onClick={() => setIsOpen(prev => !prev)}
        aria-label={isOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={isOpen}
        aria-controls="marketing-navigation"
      >
        <span className={isOpen ? styles.hamburgerLineOpen1 : ''}></span>
        <span className={isOpen ? styles.hamburgerLineOpen2 : ''}></span>
        <span className={isOpen ? styles.hamburgerLineOpen3 : ''}></span>
      </button>

      {isOpen && <div className={styles.navOverlay} onClick={close}></div>}

      <div id="marketing-navigation" className={`${styles.navLinks} ${isOpen ? styles.navLinksOpen : ''}`} onClick={event => {
        if ((event.target as HTMLElement).closest('a')) close();
      }}>
        <Link href={isLoggedIn ? "/explore" : "/login"} className={styles.navLink} onClick={close}>{l.explore}</Link>
        <Link href="/shop/" aria-current={shopActive ? 'page' : undefined} className={`${styles.navLink} ${styles.shopLink}`} onClick={close}><ShoppingBag size={17} />{shopLabel}</Link>
        <Link href="/about" className={styles.navLink} onClick={close}>{l.about}</Link>
        <CareGuideLink className={styles.navLink}>{l.careGuide}</CareGuideLink>
        <Link href="/contact" className={styles.navLink} onClick={close}>{l.contact}</Link>
        {isLoggedIn ? (
          <Link href="/dashboard" className={styles.signupBtn} onClick={close}>{l.dashboard}</Link>
        ) : (
          <>
            <Link href="/login" className={styles.loginBtn} onClick={close}>{l.signIn}</Link>
            <Link href="/login?mode=signup" className={styles.signupBtn} onClick={close}>{l.getStarted}</Link>
          </>
        )}
      </div>
    </nav>
  );
}
