'use client';

import { displayName, MAX_PACKS } from '@/lib/catalogue';
import { flyToBasket } from '@/lib/fly';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import type { Product } from '@/lib/types';
import styles from './Quantity.module.css';

export function Quantity({ product, large }: { product: Product; large?: boolean }) {
  const t = useT();
  const { cart, add } = useShop();
  const count = cart[product.id] ?? 0;
  const name = displayName(product.name);

  const addOne = (event: React.MouseEvent) => { flyToBasket(event.currentTarget); add(product.id); };

  if (!count) {
    return <button className={styles.add} data-large={large || undefined} onClick={addOne} aria-label={`${t('Add to basket')}: ${name}`}><span>{t(large ? 'Add to basket' : 'Add')}</span>{large ? null : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>}</button>;
  }
  return (
    <div className={styles.stepper} data-large={large || undefined} role="group" aria-label={name}>
      <button onClick={() => add(product.id, -1)} aria-label={t('One less')}>−</button>
      <output>{count}</output>
      <button onClick={addOne} aria-label={t('One more')} disabled={count >= MAX_PACKS}>+</button>
    </div>
  );
}
