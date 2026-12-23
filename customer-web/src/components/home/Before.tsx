'use client';

import { useT } from '@/lib/i18n';
import styles from './Before.module.css';

const facts = [
  ['What delivery costs', '₹30, or free when your basket reaches ₹499.'],
  ['When it arrives', 'The store gives you a delivery time as soon as it accepts your order.'],
  ['How you pay', 'Pay the store in cash or by UPI when it reaches you.'],
  ['If you change your mind', 'Cancel within 10 minutes, as long as the store hasn’t accepted yet.'],
];

export function Before() {
  const t = useT();
  return (
    <section className={`wrap ${styles.before}`}>
      <h2>{t('Before you order')}</h2>
      <dl>{facts.map(([question, answer]) => <div key={question}><dt>{t(question)}</dt><dd>{t(answer)}</dd></div>)}</dl>
    </section>
  );
}
