'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@/lib/i18n';
import styles from './Footer.module.css';
import { PinCheck } from './PinCheck';
import { Wordmark } from './Wordmark';

const vendorPortal = process.env.NEXT_PUBLIC_VENDOR_PORTAL_URL ?? 'http://localhost:3002/apply';

export function Footer() {
  const t = useT();
  const path = usePathname();
  return (
    <footer className={styles.footer}>
      <div className="wrap">
        {path === '/' ? <div className={styles.ask}><h2>{t('Is your street\non our round?')}</h2><PinCheck /></div> : null}
        <nav className={styles.links} aria-label="Footer">
          <Link href="/shop">{t('Shop')}</Link>
          <Link href="/orders">{t('Orders')}</Link>
          <a href={vendorPortal}>{t('Sell on Organica')}</a>
        </nav>
        <div className={styles.sign}><Wordmark /></div>
      </div>
    </footer>
  );
}
