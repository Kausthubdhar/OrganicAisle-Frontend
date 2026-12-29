'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import styles from './TabBar.module.css';

const places = [
  { href: '/', name: 'Home', icon: 'M4 11 12 4l8 7v9H4Z' },
  { href: '/shop', name: 'Shop', icon: 'M4 9h16v11H4ZM4 9l2-5h12l2 5M9 20v-6h6v6' },
  { href: '/orders', name: 'Orders', icon: 'M6 3.500h12V21l-3-2-3 2-3-2-3 2ZM9.500 9h5M9.500 13h5' },
];

/** Phones only: everything within reach of a thumb. */
export function TabBar() {
  const t = useT();
  const path = usePathname();
  const { basket, setBasketOpen } = useShop();
  const icon = (d: string) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
  return (
    <nav className={styles.bar} aria-label="Quick links">
      {places.map(({ href, name, icon: shape }) => (
        <Link key={href} href={href} aria-current={(href === '/' ? path === '/' : path.startsWith(href)) ? 'page' : undefined}>{icon(shape)}{t(name)}</Link>
      ))}
      <button onClick={() => setBasketOpen(true)} aria-haspopup="dialog">
        {icon('M4 10h16l-1.800 10H5.800ZM8 10l4-6 4 6')}{t('Basket')}
        {basket.count ? <b key={basket.count}>{basket.count}</b> : null}
      </button>
    </nav>
  );
}
