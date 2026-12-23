'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { localeStore, useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import styles from './Header.module.css';
import { Wordmark } from './Wordmark';

export function Header() {
  const t = useT();
  const path = usePathname();
  const locale = localeStore.use();
  const { basket, setBasketOpen, area } = useShop();
  const here = (href: string) => (path.startsWith(href) ? 'page' : undefined);

  return (
    <header className={styles.header} data-home={path === '/' || undefined}>
      <a className="skip" href="#content">{t('Skip to content')}</a>
      <Link href="/" className={styles.brand}><Wordmark /></Link>
      <nav className={styles.nav} aria-label="Main">
        <Link href="/shop" aria-current={here('/shop')}>{t('Shop')}</Link>
        <Link href="/orders" aria-current={here('/orders')}>{t('Orders')}</Link>
      </nav>
      <div className={styles.tools}>
        {area ? <Link href="/shop" className={styles.area}>{area.locality} {area.pin}</Link> : null}
        <button className={styles.language} onClick={() => localeStore.set(locale === 'en' ? 'te' : 'en')} lang={locale === 'en' ? 'te' : 'en'}>
          {locale === 'en' ? 'తెలుగు' : 'English'}
        </button>
        <button className={styles.basket} onClick={() => setBasketOpen(true)} aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 10h18l-2 10H5L3 10Zm4 0 4-7m6 7-4-7M9.500 13.500v3m5-3v3" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinejoin="round" strokeLinecap="round" /></svg>
          <span>{t('Basket')}</span>
          <span className={styles.count} key={basket.count}>{basket.count}</span>
        </button>
      </div>
    </header>
  );
}
