'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { DELIVERY_FEE, displayName, FREE_DELIVERY_FROM, rupees } from '@/lib/catalogue';
import { useT } from '@/lib/i18n';
import { scroller } from '@/lib/motion';
import { useShop } from '@/lib/shop';
import styles from './BasketDrawer.module.css';
import { Photo } from './Photo';
import { Quantity } from './Quantity';

export function BasketDrawer() {
  const t = useT();
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const { basket, basketOpen, setBasketOpen, add, cart } = useShop();
  const { lines, missing, subtotal } = basket;
  const free = subtotal >= FREE_DELIVERY_FROM;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (basketOpen && !element.open) { element.showModal(); scroller.lenis?.stop(); }
    if (!basketOpen && element.open) element.close();
  }, [basketOpen]);

  useEffect(() => { setBasketOpen(false); }, [path, setBasketOpen]);

  return (
    <dialog
      ref={dialog} className={styles.drawer} aria-labelledby="basket-title" data-lenis-prevent
      onClose={() => { setBasketOpen(false); scroller.lenis?.start(); }}
      onClick={(event) => { if (event.target === event.currentTarget) setBasketOpen(false); }}
    >
      <div className={styles.inner}>
        <header>
          <h2 id="basket-title">{t('Your basket')}</h2>
          <button className="textlink" onClick={() => setBasketOpen(false)} aria-label={t('Close basket')}>{t('Close')}</button>
        </header>

        {!lines.length && !missing.length ? (
          <div className={styles.empty}>
            <p>{t('Add a few things and they’ll show up here.')}</p>
            <Link className="button" href="/shop" onClick={() => setBasketOpen(false)}>{t('Browse the shop')}</Link>
          </div>
        ) : (
          <>
            <ul className={styles.lines}>
              {lines.map(({ product, quantity }) => (
                <li key={product.id}>
                  <div className={styles.thumb}><Photo product={product} sizes="96px" /></div>
                  <div>
                    <Link href={`/shop/${product.id}`}>{displayName(product.name)}</Link>
                    <p>{rupees(product.price)} / {product.unit}</p>
                    <Quantity product={product} />
                  </div>
                  <strong>{rupees(product.price * quantity)}</strong>
                </li>
              ))}
              {missing.map((item) => (
                <li key={item.id} className={styles.missing}>
                  <div>{displayName(item.name)}<p>{t('Not available at this PIN code')}</p></div>
                  <button className="textlink" onClick={() => add(item.id, -cart[item.id])}>{t('Remove')}</button>
                </li>
              ))}
            </ul>
            <footer>
              <div className={styles.delivery}>
                <span className={styles.bar}><i style={{ transform: `scaleX(${Math.min(1, subtotal / FREE_DELIVERY_FROM)})` }} /></span>
                <p>{free ? t('Delivery is free on this basket.') : `${rupees(FREE_DELIVERY_FROM - subtotal)} ${t('more for free delivery')}`}</p>
              </div>
              <dl>
                <div><dt>{t('Products')}</dt><dd>{rupees(subtotal)}</dd></div>
                <div><dt>{t('Delivery')}</dt><dd>{free ? t('Free') : rupees(DELIVERY_FEE)}</dd></div>
                <div className={styles.total}><dt>{t('Estimated total')}</dt><dd>{rupees(subtotal + (free ? 0 : DELIVERY_FEE))}</dd></div>
              </dl>
              <Link className="button" href="/checkout" aria-disabled={!lines.length} onClick={() => setBasketOpen(false)}>{t('Go to checkout')}</Link>
            </footer>
          </>
        )}
      </div>
    </dialog>
  );
}
