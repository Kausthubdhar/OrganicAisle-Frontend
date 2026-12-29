'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { categoriesOf, photoOf, sampleProducts } from '@/lib/catalogue';
import { localeStore, telugu, useT } from '@/lib/i18n';
import { calm, gsap, useGSAP } from '@/lib/motion';
import { useShop } from '@/lib/shop';
import { Photo } from '../Photo';
import styles from './Aisles.module.css';

/** One market crate per category; its produce rises when you point at it. */
export function Aisles() {
  const t = useT();
  const locale = localeStore.use();
  const { products } = useShop();
  const root = useRef<HTMLElement>(null);
  const categories = categoriesOf(products.length ? products : sampleProducts);

  useGSAP(() => {
    if (calm()) return;
    gsap.utils.toArray<HTMLElement>('li').forEach((crate) => {
      gsap.from(crate.querySelectorAll('[data-pile] > *'), { yPercent: 75, duration: 0.8, ease: 'back.out(1.5)', stagger: 0.07, scrollTrigger: { trigger: crate, start: 'top 82%' } });
    });
  }, { scope: root });

  return (
    <section ref={root} className={`wrap ${styles.aisles}`}>
      <header><h2>{t('Pick an aisle')}</h2><Link className="textlink" href="/shop">{t('See everything')}</Link></header>
      <ul>
        {categories.map((category) => {
          const pile = category.items.filter(photoOf).slice(0, 3);
          return (
            <li key={category.name}>
              <Link href={`/shop?category=${encodeURIComponent(category.name)}`}>
                <span className={styles.pile} data-pile aria-hidden="true">
                  {(pile.length ? pile : category.items.slice(0, 1)).map((product) => <span key={product.id}><i><Photo product={product} sizes="(max-width: 760px) 30vw, 14vw" /></i></span>)}
                </span>
                <span className={styles.crate}>
                  <span className={styles.name}>{t(category.name)}</span>
                  <span className={styles.more}><span lang={locale === 'te' ? 'en' : 'te'}>{locale === 'te' ? category.name : telugu(category.name)}</span><span>{category.items.length}<span className="visually-hidden"> {t('kinds')}</span></span></span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
