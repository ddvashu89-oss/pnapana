'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import styles from './Footer.module.css';

export default function Footer() {
  const pathname = usePathname();
  const { t, language } = useLanguage();

  if (/^\/(admin|login|forgot-password|reset-password)(\/|$)/.test(pathname)) return null;

  return (
    <footer className={styles.footer}>
      <p className={styles.tagline}>{language === 'hi' ? 'बस पनपने दो।' : 'Bas Panapne Do.'}</p>
      <nav className={styles.links} aria-label={t('footer.company')}>
        <Link href="/shop/">{t('nav.shop')}</Link>
        <Link href="/care-guide">{language === 'hi' ? 'देखभाल गाइड' : 'Care guide'}</Link>
        <Link href="/about">{t('footer.aboutUs')}</Link>
        <Link href="/contact">{t('footer.contact')}</Link>
        <Link href="/privacy-policy">{t('footer.privacyPolicy')}</Link>
        <Link href="/terms-of-service">{t('footer.termsOfService')}</Link>
      </nav>
    </footer>
  );
}
