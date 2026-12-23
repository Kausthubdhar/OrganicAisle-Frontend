'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { photoOf, rupees, sampleProducts, varietyName } from '@/lib/catalogue';
import { useT } from '@/lib/i18n';
import { calm, gsap, useGSAP } from '@/lib/motion';
import { useShop } from '@/lib/shop';
import type { Product } from '@/lib/types';
import { Photo } from '../Photo';
import styles from './Varieties.module.css';

const families: Array<{ name: string; test: (product: Product) => boolean }> = [
  { name: 'Mango', test: (item) => /^mango\b|rasalu/i.test(item.name) && !item.unit.startsWith('5') },
  { name: 'Banana', test: (item) => /^banana\b(?! (stem|leaves))/i.test(item.name) },
  { name: 'Brinjal', test: (item) => /^brinjal\b/i.test(item.name) },
];

export function Varieties() {
  const t = useT();
  const { products } = useShop();
  const root = useRef<HTMLElement>(null);
  const rail = useRef<HTMLUListElement>(null);
  const [chosen, setChosen] = useState('Mango');
  const groups = families.map((family) => {
    const live = products.filter(family.test);
    return { name: family.name, items: (live.length > 2 ? live : sampleProducts.filter(family.test)).toSorted((a, b) => Number(Boolean(photoOf(b))) - Number(Boolean(photoOf(a)))) };
  });
  const group = groups.find((item) => item.name === chosen)!;

  // Dealt in from the right whenever the family changes.
  useGSAP(() => {
    rail.current?.scrollTo({ left: 0 });
    if (calm()) return;
    gsap.from(`.${styles.card}`, { x: 160, rotate: 4, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: { each: 0.06, amount: 0.4 }, clearProps: 'all', scrollTrigger: { trigger: rail.current, start: 'top 85%' } });
  }, { scope: root, dependencies: [chosen], revertOnUpdate: true });

  return (
    <section ref={root} className={styles.section}>
      <div className={`wrap ${styles.head}`}>
        <h2>{t('We don’t just\nsay “mango”.')}</h2>
        <div>
          <p>{t('Every variety is listed under the name you’d ask for at the market.')}</p>
          <div className={styles.choices} role="group" aria-label={t('kinds')}>
            {groups.map((item) => <button key={item.name} aria-pressed={item.name === chosen} onClick={() => setChosen(item.name)}>{t(item.name)} <span>{item.items.length}</span></button>)}
          </div>
        </div>
      </div>
      <ul ref={rail} className={styles.rail} data-lenis-prevent-horizontal tabIndex={0} aria-label={t(chosen)}>
        {group.items.map((product) => (
          <li key={product.id} className={styles.card}>
            <Link href={`/shop/${product.id}`}>
              <span className={styles.photo}><Photo product={product} sizes="(max-width: 700px) 66vw, 26vw" /></span>
              <h3>{varietyName(product.name)}</h3>
              <p>{rupees(product.price)} / {product.unit}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
