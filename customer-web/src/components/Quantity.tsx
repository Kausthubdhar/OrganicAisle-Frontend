'use client';

import { displayName, MAX_PACKS } from '@/lib/catalogue';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import type { Product } from '@/lib/types';
import styles from './Quantity.module.css';

export function Quantity({ product, large }: { product: Product; large?: boolean }) {
  const t = useT();
  const { cart, add } = useShop();
  const count = cart[product.id] ?? 0;
  const name = displayName(product.name);

  if (!count) {
    return <button className={styles.add} data-large={large || undefined} onClick={() => add(product.id)} aria-label={`${t('Add to basket')}: ${name}`}>{t(large ? 'Add to basket' : 'Add')}</button>;
  }
  return (
    <div className={styles.stepper} data-large={large || undefined} role="group" aria-label={name}>
      <button onClick={() => add(product.id, -1)} aria-label={t('One less')}>−</button>
      <output>{count}</output>
      <button onClick={() => add(product.id)} aria-label={t('One more')} disabled={count >= MAX_PACKS}>+</button>
    </div>
  );
}
