'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { aisleOf, barOf } from '@/lib/aisles';
import { categoriesOf, searchProducts } from '@/lib/catalogue';
import { useT } from '@/lib/i18n';
import { onPhone } from '@/lib/motion';
import { useShop } from '@/lib/shop';
import type { Product } from '@/lib/types';
import { AisleArt } from './AisleArt';
import { PinCheck } from './PinCheck';
import { ProductCard } from './ProductCard';
import styles from './ShopFloor.module.css';

const sorts: Record<string, ((a: Product, b: Product) => number) | null> = {
  'Shelf order': null,
  'Price, low to high': (a, b) => a.price - b.price,
  'Price, high to low': (a, b) => b.price - a.price,
};

export function ShopFloor() {
  const t = useT();
  const router = useRouter();
  const category = useSearchParams().get('category') ?? '';
  const { products, catalogueState, area, track } = useShop();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('Shelf order');
  const [changing, setChanging] = useState(false);

  const categories = categoriesOf(products);
  const found = searchProducts(products, category, query);
  const order = sorts[sort];
  const shown = order ? found.toSorted(order) : found;
  // With nothing narrowed down, the shop reads aisle by aisle.
  const aisles = !category && !query.trim() && !order ? categories : [{ name: '', items: shown }];

  const paint = category ? aisleOf(category).paint : 'peach';

  const strip = useRef<HTMLDivElement>(null);
  const ready = categories.length > 0;
  // On phones the strip shows about three aisles, so bring the chosen one into view.
  useEffect(() => {
    const row = strip.current;
    const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !chosen || !onPhone()) return;
    row.scrollLeft += chosen.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - chosen.offsetWidth) / 2;
  }, [category, ready]);

  function choose(name: string) {
    router.replace(name ? `/shop?category=${encodeURIComponent(name)}` : '/shop', { scroll: false });
    if (name) track({ type: 'CATEGORY_SELECTED', category: name });
  }

  return (
    <div className={`wrap ${styles.shop}`} data-bar={barOf(paint)}>
      <header className={styles.top} data-paint={paint}>
        <h1>{t(category || 'Shop')}<small>{(category ? found : products).length} {t('kinds')}</small></h1>
        {category ? <AisleArt name={category} className={styles.art} sizes="(max-width: 760px) 70vw, 1px" /> : <span className={styles.art} aria-hidden="true"><Image src="/aisles/basket.webp" alt="" fill sizes="(max-width: 760px) 60vw, 1px" style={{ objectFit: 'contain' }} /></span>}
        {area && !changing ? (
          <p>{t('Delivering to')} <strong>{area.locality} {area.pin}</strong> <button className="textlink" onClick={() => setChanging(true)}>{t('Change')}</button></p>
        ) : (
          <>
            {changing ? null : <button className={`textlink ${styles.ask}`} onClick={() => setChanging(true)}>{t('Do we deliver to you?')}</button>}
            <div className={styles.pin} data-open={changing || undefined}><PinCheck showShopLink={false} onServed={() => setChanging(false)} /></div>
          </>
        )}
      </header>

      <div className={styles.sheet}>
        {catalogueState === 'sample' ? <p className={styles.notice} role="status">{t('Showing sample prices. Live stock isn’t connected right now, so orders can’t be placed.')}</p> : null}

        <div className={styles.bar}>
          <div className={styles.search}>
            <label className="visually-hidden" htmlFor="search">{t('Search products')}</label>
            <input id="search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Search tomato, gongura, mango…')} />
          </div>
          <label className={styles.sort}>
            <span className="visually-hidden">{t('Sort')}</span>
            <select value={sort} onChange={(event) => setSort(event.target.value)}>{Object.keys(sorts).map((name) => <option key={name} value={name}>{t(name)}</option>)}</select>
          </label>
          <div ref={strip} className={styles.categories} role="group" aria-label={t('Shop by category')} data-lenis-prevent-horizontal>
            {['', ...categories.map((item) => item.name)].map((name) => (
              <button key={name} aria-pressed={category === name} onClick={() => choose(name)}>{t(name || 'Everything')}</button>
            ))}
          </div>
        </div>

        <div aria-busy={catalogueState === 'loading'}>
          <p className="visually-hidden" role="status">{shown.length} {t('Products')}</p>
          {shown.length ? aisles.map((aisle, a) => (
            <section key={aisle.name} className={styles.aisle}>
              {aisle.name ? <h2 data-paint={aisleOf(aisle.name).paint}><span>{t(aisle.name)}</span><AisleArt name={aisle.name} className={styles.art} sizes="(max-width: 760px) 44vw, 1px" /></h2> : null}
              <div className={styles.grid}>{aisle.items.map((product, i) => <ProductCard key={product.id} product={product} eager={a === 0 && i < 4} />)}</div>
            </section>
          )) : (
            <div className={styles.empty}>
              <h2>{t(products.length ? 'No matching products' : 'Nothing is on sale at this PIN code yet.')}</h2>
              <button className="button" onClick={() => { if (products.length) { setQuery(''); choose(''); } else setChanging(true); }}>{t(products.length ? 'See everything' : 'Try another PIN code')}</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
