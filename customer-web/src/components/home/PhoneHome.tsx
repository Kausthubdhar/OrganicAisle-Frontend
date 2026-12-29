'use client';

import Image from 'next/image';
import Link from 'next/link';
import { aisleOf, inAisleOrder } from '@/lib/aisles';
import { categoriesOf, sampleProducts } from '@/lib/catalogue';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import { AisleArt } from '../AisleArt';
import styles from './PhoneHome.module.css';

/** What phones open with: a still basket, then every aisle in its own colour. */
export function PhoneHome() {
  const t = useT();
  const { products } = useShop();
  const categories = inAisleOrder(categoriesOf(products.length ? products : sampleProducts));
  return (
    <div className={styles.phone} data-bar="peach">
      <section className={styles.hero}>
        <h1>{t('Walk the aisle.\nFill the basket.')}</h1>
        {/* Computers hide this, so they are told it is tiny and fetch almost nothing. */}
        <Image src="/aisles/basket.webp" alt="" width={1120} height={968} loading="eager" fetchPriority="high" sizes="(max-width: 760px) 96vw, (max-height: 500px) 45vw, 1px" />
      </section>
      <nav aria-label={t('Shop by category')}>
        {categories.map(({ name, items }) => (
          <Link key={name} href={`/shop?category=${encodeURIComponent(name)}`} className={styles.band} data-paint={aisleOf(name).paint}>
            <span className={styles.name}>{t(name)}<small>{items.length} {t('kinds')}</small></span>
            <AisleArt name={name} className={styles.art} sizes="(max-width: 760px) 66vw, 300px" />
          </Link>
        ))}
      </nav>
    </div>
  );
}
