'use client';

import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import styles from './BasketButton.module.css';

export function BasketButton() {
  const t = useT();
  const { basket, setBasketOpen } = useShop();
  return (
    <button className={styles.basket} data-basket data-full={basket.count > 0 || undefined} onClick={() => setBasketOpen(true)} aria-haspopup="dialog">
      <svg viewBox="0 0 48 46" aria-hidden="true">
        <g className={styles.food}>
          <path d="M31 16C29 9 31 5 34 2c3 4 3 9 1 14Z" fill="#2f8f3c" />
          <path d="M26.500 11h11l-3 18h-5Z" fill="#f47a20" />
          <circle cx="17.500" cy="17" r="8" fill="#e2402f" /><path d="m17.500 7 1.800 3 3.400.300-2.700 2-2.500-.600-2.500.600-2.700-2 3.400-.300Z" fill="#2f8f3c" />
        </g>
        <path d="M10 21C11 4 37 4 38 21" fill="none" stroke="#1d3a2a" strokeWidth="3" strokeLinecap="round" className={styles.handle} />
        <path d="M4 20h40a2.500 2.500 0 0 1 2.400 3l-.4 2H2l-.4-2A2.500 2.500 0 0 1 4 20Z" fill="#c23121" />
        <path d="M4.500 25h39l-3 16.500A4 4 0 0 1 36.600 45H11.400a4 4 0 0 1-3.900-3.500Z" fill="#e2402f" />
        <path d="M14 30.500 15 39M20.800 30.500l.4 8.500M27.200 30.500l-.4 8.500M34 30.500 33 39" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" />
      </svg>
      <span className={styles.word}>{t('Basket')}</span>
      <span className={styles.count} key={basket.count}>{basket.count}</span>
    </button>
  );
}
