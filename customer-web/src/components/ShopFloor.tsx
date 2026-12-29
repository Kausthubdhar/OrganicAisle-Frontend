'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { categoriesOf, searchProducts } from '@/lib/catalogue';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import type { Product } from '@/lib/types';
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

  function choose(name: string) {
    router.replace(name ? `/shop?category=${encodeURIComponent(name)}` : '/shop', { scroll: false });
    if (name) track({ type: 'CATEGORY_SELECTED', category: name });
  }

  return (
    <div className={`wrap ${styles.shop}`}>
      <header className={styles.top}>
        <h1>{t(category || 'Shop')}</h1>
        {area && !changing ? (
          <p>{t('Delivering to')} <strong>{area.locality} {area.pin}</strong> <button className="textlink" onClick={() => setChanging(true)}>{t('Change')}</button></p>
        ) : <PinCheck showShopLink={false} onServed={() => setChanging(false)} />}
      </header>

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
        <div className={styles.categories} role="group" aria-label={t('Shop by category')} data-lenis-prevent-horizontal>
          {['', ...categories.map((item) => item.name)].map((name) => (
            <button key={name} aria-pressed={category === name} onClick={() => choose(name)}>{t(name || 'Everything')}</button>
          ))}
        </div>
      </div>

      <div aria-busy={catalogueState === 'loading'}>
        <p className="visually-hidden" role="status">{shown.length} {t('Products')}</p>
        {shown.length ? aisles.map((aisle, a) => (
          <section key={aisle.name} className={styles.aisle}>
            {aisle.name ? <h2><span>{t(aisle.name)}</span></h2> : null}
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
  );
}
