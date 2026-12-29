'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { BasketButton } from './BasketButton';
import styles from './TabBar.module.css';

/** Phones only: the basket sits at the bottom, so whatever is added falls into it. */
export function TabBar() {
  const t = useT();
  const path = usePathname();
  const here = (href: string) => (path.startsWith(href) ? 'page' : undefined);
  return (
    <nav className={styles.bar} aria-label="Quick links">
      <Link href="/shop" aria-current={here('/shop')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20V9m18 11V9M3 13h18M3 19h18M6 13V9.500m4 3.500V7m4 6V9m4 4V7.500" /></svg>
        {t('Shop')}
      </Link>
      <BasketButton />
      <Link href="/orders" aria-current={here('/orders')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.500h14V21l-3.500-2-3.500 2-3.500-2L5 21ZM9 8.500h6M9 13h6" /></svg>
        {t('Orders')}
      </Link>
    </nav>
  );
}
