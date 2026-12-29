'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { displayName, rupees } from '@/lib/catalogue';
import { localeStore, useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import type { Order, OrderStatus } from '@/lib/types';
import styles from './Orders.module.css';
import { SignIn } from './SignIn';

const labels: Record<OrderStatus, string> = {
  PENDING_VENDOR_ACCEPTANCE: 'Awaiting vendor acceptance', ACCEPTED: 'Accepted', PACKED: 'Packed',
  OUT_FOR_DELIVERY: 'Out for delivery', DELIVERED: 'Delivered', CANCELLED: 'Cancelled', REJECTED: 'Unable to fulfil',
};
const REFRESH_MS = 30_000, CANCEL_MS = 10 * 60_000;

export function Orders() {
  const t = useT();
  const placed = useSearchParams().get('placed');
  const { customer, setCustomer, noteError } = useShop();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [now, setNow] = useState(0);
  const [error, setError] = useState('');
  const customerId = customer?.id;

  const load = useCallback(() => api.orders().then(
    (list) => { setOrders(list); setNow(Date.now()); setError(''); },
    (failure) => setError(noteError(failure)),
  ), [noteError]);

  useEffect(() => {
    if (!customerId) return;
    const refresh = () => { if (!document.hidden) void load(); };
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [customerId, load]);

  if (!customer) {
    return <div className={`wrap ${styles.orders}`} data-bar="peach"><h1>{t('Orders')}</h1>{customer === null ? <section className={styles.signin}><h2>{t('Sign in to see your orders')}</h2><SignIn /></section> : <p>…</p>}</div>;
  }

  return (
    <div className={`wrap ${styles.orders}`} data-bar="peach">
      <h1>{t('Orders')}</h1>
      {placed && orders?.some((order) => order.id === placed && order.status === 'PENDING_VENDOR_ACCEPTANCE') ? <p className={styles.placed} role="status"><strong>{t('Order placed.')}</strong> {t('The store has it now. You’ll see a delivery time here once it accepts.')}</p> : null}
      {error ? <p className="error" role="alert">{t(error)}</p> : null}
      {orders === null && !error ? <p role="status">…</p> : null}
      {orders?.length === 0 ? <div className={styles.none}><p>{t('Your first order will appear here.')}</p><Link className="button" href="/shop">{t('Browse the shop')}</Link></div> : null}
      {orders?.map((order, i) => <OrderCard key={order.id} order={order} open={order.id === placed || (!placed && i === 0)} now={now} onChanged={load} />)}

      <section className={styles.account}>
        <h2>{t('Account')}</h2>
        <p>{t('Signed in as')} <strong>{customer.phone}</strong> <button className="textlink" onClick={() => { api.signOut().then(() => { setCustomer(null); setOrders(null); }, (failure) => setError(noteError(failure))); }}>{t('Sign out')}</button></p>
        <label className={styles.consent}>
          <input type="checkbox" checked={customer.analyticsConsent} onChange={(event) => { api.privacy(event.target.checked).then(setCustomer, (failure) => setError(noteError(failure))); }} />
          <span><strong>{t('Share shop activity')}</strong>{t('Product views, categories, basket changes and checkout starts. Off unless you turn it on; turning it off deletes what was stored.')}</span>
        </label>
      </section>
    </div>
  );
}

function OrderCard({ order, open, now, onChanged }: { order: Order; open: boolean; now: number; onChanged: () => Promise<void> }) {
  const t = useT();
  const locale = localeStore.use();
  const { noteError } = useShop();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const when = (value: string) => new Intl.DateTimeFormat(locale === 'te' ? 'te-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(value));
  const stopped = order.status === 'CANCELLED' || order.status === 'REJECTED';
  const steps: Array<[string, string | null]> = [
    ['Order placed', order.placedAt], ['Accepted by local source', order.acceptedAt], ['Packed with care', order.packedAt],
    ['Out for delivery', order.outForDeliveryAt], ['Delivered', order.deliveredAt],
  ];
  const cancellable = order.status === 'PENDING_VENDOR_ACCEPTANCE' && now - new Date(order.placedAt).getTime() < CANCEL_MS;

  async function cancel() {
    setBusy(true); setError('');
    try { await api.cancelOrder(order.id); await onChanged(); } catch (failure) { setError(noteError(failure)); } finally { setBusy(false); setAsking(false); }
  }

  return (
    <details className={styles.order} open={open} data-status={order.status}>
      <summary>
        <span className={styles.status}>{t(labels[order.status])}</span>
        <span>{order.orderNumber}<br />{when(order.placedAt)}</span>
        <strong>{rupees(order.total)}</strong>
      </summary>
      <div className={styles.detail}>
        <div>
          {!stopped ? (
            <ol className={styles.track}>{steps.map(([name, time]) => <li key={name} data-done={Boolean(time) || undefined}><strong>{t(name)}</strong>{time ? <span>{when(time)}</span> : null}</li>)}</ol>
          ) : <p>{t(order.status === 'CANCELLED' ? 'This order was cancelled.' : 'No same-price local source could take this order. Please place a new order later.')}</p>}
          {!stopped && order.status !== 'DELIVERED' ? <p>{order.estimatedDeliveryAt ? `${t('Vendor estimate')}: ${when(order.estimatedDeliveryAt)}` : t('Vendor estimate will appear after acceptance.')}</p> : null}
        </div>
        <div>
          <ul className={styles.items}>
            {order.items.map((item) => <li key={item.sku}><span>{displayName(item.name)}<small>{item.quantity} × {item.unit}</small></span><span>{rupees(item.lineTotal)}</span></li>)}
            <li><span>{t('Delivery')}</span><span>{order.deliveryFee ? rupees(order.deliveryFee) : t('Free')}</span></li>
          </ul>
          {!stopped ? <p>{t('Pay vendor on delivery')}. {t('Cash or the vendor’s UPI')}. {t(order.paymentStatus === 'COLLECTED' ? 'Vendor marked payment collected' : 'Not collected yet')}.</p> : null}
          {cancellable && !asking ? <button className="button quiet" onClick={() => setAsking(true)}>{t('Cancel order')}</button> : null}
          {cancellable && asking ? (
            <div className={styles.ask} role="alert">
              <p><strong>{t('Cancel this order?')}</strong> {t('This will release the reserved items. You cannot undo cancellation.')}</p>
              <button className="button" onClick={cancel} disabled={busy}>{t('Yes, cancel it')}</button>
              <button className="textlink" onClick={() => setAsking(false)}>{t('Keep order')}</button>
            </div>
          ) : null}
          {error ? <p className="error" role="alert">{t(error)}</p> : null}
        </div>
      </div>
    </details>
  );
}
