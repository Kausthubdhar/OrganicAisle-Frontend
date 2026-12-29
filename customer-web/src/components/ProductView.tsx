'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { aisleOf, barOf } from '@/lib/aisles';
import { displayName, rupees } from '@/lib/catalogue';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import { Photo } from './Photo';
import { ProductCard } from './ProductCard';
import styles from './ProductView.module.css';
import { Quantity } from './Quantity';

export function ProductView({ id }: { id: string }) {
  const t = useT();
  const { products, catalogueState, track } = useShop();
  const product = products.find((item) => item.id === id);

  useEffect(() => { track({ type: 'PRODUCT_VIEW', sku: id }); }, [id, track]);

  if (!product) {
    return (
      <div className={`wrap ${styles.missing}`} aria-busy={catalogueState === 'loading'}>
        {catalogueState === 'loading' ? <p>{t('Loading fresh products…')}</p> : <><h1>{t('This product isn’t available right now.')}</h1><Link className="button" href="/shop">{t('Back to the shop')}</Link></>}
      </div>
    );
  }

  const others = products.filter((item) => item.category === product.category && item.id !== id).slice(0, 4);
  return (
    <div className="wrap" data-bar={barOf(aisleOf(product.category).paint)}>
      <div className={styles.view} data-shelf>
        <div className={styles.photo}><Photo product={product} sizes="(max-width: 860px) 100vw, 56vw" eager /></div>
        <div className={styles.copy}>
          <Link className="textlink" href={`/shop?category=${encodeURIComponent(product.category)}`}>{t(product.category)}</Link>
          <h1>{displayName(product.name)}</h1>
          <p className={styles.price}><strong>{rupees(product.price)}</strong> / {product.unit}</p>
          <div className={styles.buy}><Quantity product={product} large />{product.stock.startsWith('Only') ? <span>{product.stock}</span> : null}</div>
          <p>{t('This is the lowest price near you. Your basket confirms the exact price from one store before you order.')}</p>
          <dl>
            <div><dt>{t('When it arrives')}</dt><dd>{t('The store gives you a delivery time as soon as it accepts your order.')}</dd></div>
            <div><dt>{t('How you pay')}</dt><dd>{t('Pay the store in cash or by UPI when it reaches you.')}</dd></div>
          </dl>
        </div>
      </div>
      {others.length ? (
        <section className={styles.more}>
          <h2>{t('More from')} {t(product.category)}</h2>
          <div>{others.map((item) => <ProductCard key={item.id} product={item} />)}</div>
        </section>
      ) : null}
    </div>
  );
}
