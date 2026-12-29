'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@/lib/i18n';
import styles from './Footer.module.css';
import { PinCheck } from './PinCheck';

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
          <a href={vendorPortal}>{t('Sell on Organica AIsle')}</a>
        </nav>
        <Image className={styles.sign} src="/brand/logo-tagline-on-dark.svg" alt="Organica AIsle, Smart Living Experience" width={1225} height={228} />
      </div>
    </footer>
  );
}
