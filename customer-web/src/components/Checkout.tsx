'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { displayName, rupees } from '@/lib/catalogue';
import { useT } from '@/lib/i18n';
import { areaStore, cartStore, useShop } from '@/lib/shop';
import type { Address, BasketLine, Quote } from '@/lib/types';
import styles from './Checkout.module.css';
import { SignIn } from './SignIn';

export function Checkout() {
  const t = useT();
  const router = useRouter();
  const { customer, basket, area, track, noteError, catalogueState } = useShop();
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [addressId, setAddressId] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [quoted, setQuoted] = useState<{ key: string; quote?: Quote; error?: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [placing, setPlacing] = useState(false);
  const [unsure, setUnsure] = useState(false);
  const counted = useRef(false);
  // Set before the first await: a second click lands before React can disable the button.
  const sending = useRef(false);

  const customerId = customer?.id;
  const address = addresses?.find((item) => item.id === addressId);
  const key = JSON.stringify([addressId, basket.items, attempt]);
  const answer = quoted?.key === key ? quoted : null;

  useEffect(() => {
    if (!counted.current && basket.items.length && customerId) { counted.current = true; track({ type: 'CHECKOUT_STARTED' }); }
  }, [basket.items.length, customerId, track]);

  /** The shelf follows the delivery address, so prices match what can be delivered. */
  const choose = useCallback((next: Address) => {
    setAddressId(next.id); setAdding(false); setError('');
    areaStore.set({ pin: next.pincode, locality: next.locality });
  }, []);

  useEffect(() => {
    if (!customerId) return;
    let current = true;
    api.addresses().then((list) => {
      if (!current) return;
      setAddresses(list);
      const pin = areaStore.get()?.pin;
      const best = list.find((item) => item.pincode === pin) ?? (pin ? undefined : list[0]);
      if (best) choose(best); else setAdding(!list.length);
    }, (failure) => { if (current) setError(noteError(failure)); });
    return () => { current = false; };
  }, [customerId, choose, noteError]);

  useEffect(() => {
    const [id, items] = JSON.parse(key) as [string, BasketLine[]];
    if (!id || !items.length || catalogueState === 'loading') return;
    let current = true;
    api.quote(id, items).then(
      (quote) => { if (current) setQuoted({ key, quote }); },
      (failure) => { if (current) setQuoted({ key, error: noteError(failure) }); },
    );
    return () => { current = false; };
  }, [key, catalogueState, noteError]);

  async function saveAddress(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    if (!form.addressLine1.trim() || !form.locality.trim() || !/^\d{6}$/.test(form.pincode)) return setError('Add your address, locality, and six-digit PIN code to continue.');
    if (sending.current) return;
    sending.current = true;
    setPlacing(true); setError('');
    try {
      const saved = await api.addAddress(form);
      setAddresses((list) => [saved, ...(list ?? [])]);
      choose(saved);
    } catch (failure) { setError(noteError(failure)); } finally { sending.current = false; setPlacing(false); }
  }

  async function place() {
    if (!answer?.quote || sending.current) return;
    sending.current = true;
    setPlacing(true); setError('');
    try {
      const order = await api.placeOrder(addressId, basket.items, answer.quote.quoteId);
      cartStore.set({});
      router.push(`/orders?placed=${order.id}`);
    } catch (failure) {
      sending.current = false;
      setPlacing(false);
      // Without an answer the order may exist, so a blind retry could double it.
      if (failure instanceof ApiError && failure.unreachable) return setUnsure(true);
      setError(noteError(failure));
      setAttempt((count) => count + 1);
    }
  }

  if (!basket.items.length && catalogueState !== 'loading' && !placing) {
    return <div className={`wrap ${styles.empty}`}><h1>{t('Your basket is empty')}</h1><Link className="button" href="/shop">{t('Browse the shop')}</Link></div>;
  }

  return (
    <div className={`wrap ${styles.checkout}`} data-bar="peach">
      <h1>{t('Checkout')}</h1>
      <div className={styles.columns}>
        <div>
          <section className={styles.step}>
            <h2>{t('Your number')}</h2>
            {customer === undefined ? <p>…</p> : customer ? <p>{t('Signed in as')} <strong>{customer.phone}</strong></p> : <SignIn />}
          </section>

          <section className={styles.step} data-waiting={!customer || undefined}>
            <h2>{t('Your address')}</h2>
            {customer && addresses?.length && !adding ? (
              <>
                <div className={styles.addresses} role="radiogroup" aria-label={t('Your address')}>
                  {addresses.map((item) => (
                    <label key={item.id}>
                      <input type="radio" name="address" checked={item.id === addressId} onChange={() => choose(item)} />
                      <span><strong>{item.addressLine1}</strong>{[item.addressLine2, item.landmark, item.locality, item.pincode].filter(Boolean).join(', ')}</span>
                    </label>
                  ))}
                </div>
                <button className="textlink" onClick={() => { setAdding(true); setAddressId(''); }}>{t('Add a new address')}</button>
              </>
            ) : null}
            {customer && adding ? (
              <form className={styles.form} onSubmit={saveAddress} noValidate>
                <div className="field"><label htmlFor="line1">{t('House / flat and street')}</label><input id="line1" name="addressLine1" autoComplete="address-line1" placeholder={t('e.g. Flat 204, Green Heights')} /></div>
                <div className={styles.pair}>
                  <div className="field"><label htmlFor="locality">{t('Locality')}</label><input id="locality" name="locality" autoComplete="address-level3" defaultValue={area?.locality} /></div>
                  <div className="field"><label htmlFor="pincode">{t('PIN code')}</label><input id="pincode" name="pincode" inputMode="numeric" maxLength={6} autoComplete="postal-code" defaultValue={area?.pin} /></div>
                </div>
                <div className="field"><label htmlFor="landmark">{t('Landmark')} {t('(optional)')}</label><input id="landmark" name="landmark" placeholder={t('e.g. Near metro station')} /></div>
                <div className={styles.actions}>
                  <button className="button" disabled={placing}>{t(placing ? 'Saving…' : 'Save address')}</button>
                  {addresses?.length ? <button type="button" className="textlink" onClick={() => { setAdding(false); choose(addresses[0]); }}>{t('Use a saved address')}</button> : null}
                </div>
              </form>
            ) : null}
          </section>
          {error ? <p className="error" role="alert">{t(error)}</p> : null}
        </div>

        <aside className={styles.bill} aria-label={t('Your order')}>
          <h2>{t('Your order')}</h2>
          <ul>
            {(answer?.quote?.items ?? basket.lines.map(({ product, quantity }) => ({ sku: product.id, name: product.name, unit: product.unit, quantity, lineTotal: product.price * quantity }))).map((line) => (
              <li key={line.sku}><span>{displayName(line.name)}<small>{line.quantity} × {line.unit}</small></span><span>{rupees(line.lineTotal)}</span></li>
            ))}
          </ul>
          {answer?.quote ? (
            <>
              <dl>
                <div><dt>{t('Delivery')}</dt><dd>{answer.quote.deliveryFee ? rupees(answer.quote.deliveryFee) : t('Free')}</dd></div>
                <div className={styles.total}><dt>{t('Total payable to vendor')}</dt><dd>{rupees(answer.quote.total)}</dd></div>
              </dl>
              {address ? <p>{t('Deliver to')} {address.addressLine1}, {address.locality} {address.pincode}</p> : null}
              {unsure ? (
                <div role="alert"><p className="error">{t('We couldn’t confirm whether your order went through. Check your orders before trying again.')}</p><Link className="button" href="/orders">{t('View orders')}</Link></div>
              ) : <button className="button" onClick={place} disabled={placing}>{t(placing ? 'Placing order…' : 'Place order')}</button>}
              <p>{t('Pay the vendor directly on delivery.')} {t('You can cancel within 10 minutes while the vendor has not accepted.')}</p>
            </>
          ) : answer?.error ? (
            <div role="alert"><p className="error">{t(answer.error)}</p><button className="textlink" onClick={() => setAttempt((count) => count + 1)}>{t('Check again')}</button></div>
          ) : <p role="status">{t(addressId ? 'Checking one source\'s stock and exact prices…' : 'Choose an address to see exact prices.')}</p>}
        </aside>
      </div>
    </div>
  );
}
