'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { localeStore, useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import { BasketButton } from './BasketButton';
import styles from './Header.module.css';
import { Logo } from './Logo';

export function Header() {
  const t = useT();
  const path = usePathname();
  const locale = localeStore.use();
  const { area } = useShop();
  const here = (href: string) => (path.startsWith(href) ? 'page' : undefined);

  return (
    <header className={styles.header} data-home={path === '/' || undefined}>
      <a className="skip" href="#content">{t('Skip to content')}</a>
      <Link href="/" className={styles.brand}><Logo /></Link>
      <nav className={styles.nav} aria-label="Main">
        <Link href="/shop" aria-current={here('/shop')}>{t('Shop')}</Link>
        <Link href="/orders" aria-current={here('/orders')}>{t('Orders')}</Link>
      </nav>
      <div className={styles.tools}>
        {area ? <Link href="/shop" className={styles.area}>{area.locality} {area.pin}</Link> : null}
        <button className={styles.language} onClick={() => localeStore.set(locale === 'en' ? 'te' : 'en')} lang={locale === 'en' ? 'te' : 'en'}>
          {locale === 'en' ? 'తెలుగు' : 'English'}
        </button>
        <span className={styles.basket}><BasketButton /></span>
      </div>
    </header>
  );
}
