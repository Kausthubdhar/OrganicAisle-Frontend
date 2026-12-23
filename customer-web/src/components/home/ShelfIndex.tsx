'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { categoriesOf, photoOf, sampleProducts } from '@/lib/catalogue';
import { localeStore, telugu, useT } from '@/lib/i18n';
import { calm, gsap, useGSAP } from '@/lib/motion';
import { useShop } from '@/lib/shop';
import { Photo } from '../Photo';
import styles from './ShelfIndex.module.css';

export function ShelfIndex() {
  const t = useT();
  const locale = localeStore.use();
  const { products } = useShop();
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const categories = categoriesOf(products.length ? products : sampleProducts);
  const shown = Math.min(active, categories.length - 1);

  useGSAP(() => {
    if (calm()) return;
    gsap.from('li', { yPercent: 60, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.05, scrollTrigger: { trigger: 'ul', start: 'top 82%' } });
  }, { scope: root });

  return (
    <section ref={root} className={`wrap ${styles.shelf}`}>
      <header><h2>{t('On the shelf')}</h2><Link className="textlink" href="/shop">{t('See everything')}</Link></header>
      <div className={styles.columns}>
        <ul>
          {categories.map((category, i) => {
            const other = locale === 'te' ? category.name : telugu(category.name);
            const cover = category.items.find(photoOf) ?? category.items[0];
            return (
              <li key={category.name}>
                <Link href={`/shop?category=${encodeURIComponent(category.name)}`} data-active={i === shown || undefined} onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)}>
                  <span className={styles.thumb}><Photo product={cover} sizes="96px" /></span>
                  <span className={styles.name}>{t(category.name)}</span>
                  <span className={styles.other} lang={locale === 'te' ? 'en' : 'te'}>{other}</span>
                  <span className={styles.count}>{category.items.length}<span className="visually-hidden"> {t('kinds')}</span></span>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className={styles.window} aria-hidden="true">
          {categories.map((category, i) => (
            <div key={category.name} data-active={i === shown || undefined}>
              {category.items.filter(photoOf).slice(0, 4).map((product) => <span key={product.id}><Photo product={product} sizes="22vw" /></span>)}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
