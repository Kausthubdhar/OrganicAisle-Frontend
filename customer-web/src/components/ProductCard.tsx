'use client';

import Link from 'next/link';
import { displayName, rupees } from '@/lib/catalogue';
import { useT } from '@/lib/i18n';
import type { Product } from '@/lib/types';
import { Photo } from './Photo';
import styles from './ProductCard.module.css';
import { Quantity } from './Quantity';

export function ProductCard({ product, eager }: { product: Product; eager?: boolean }) {
  const t = useT();
  return (
    <article className={styles.card} data-shelf>
      <div className={styles.photo}>
        <Photo product={product} eager={eager} sizes="(max-width: 640px) 48vw, (max-width: 1100px) 32vw, 24vw" />
        <div className={styles.action}><Quantity product={product} /></div>
      </div>
      <h3><Link href={`/shop/${product.id}`}>{displayName(product.name)}</Link></h3>
      <p className={styles.rail}><span><strong>{rupees(product.price)}</strong> / {product.unit}</span></p>
      {product.stock.startsWith('Only') ? <p className={styles.stock}>{product.stock}</p> : null}
      <span className="visually-hidden">{t('Verified local source')}</span>
    </article>
  );
}
