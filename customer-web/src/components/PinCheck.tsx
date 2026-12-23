'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { areaStore } from '@/lib/shop';
import type { ServiceArea } from '@/lib/types';
import styles from './PinCheck.module.css';

type Result = { kind: 'yes'; locality: string } | { kind: 'no'; areas: ServiceArea[] } | { kind: 'error'; message: string };

export function PinCheck({ onServed, showShopLink = true }: { onServed?: () => void; showShopLink?: boolean }) {
  const t = useT();
  const id = useId();
  const saved = areaStore.use();
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const pin = typed ?? saved?.pin ?? '';

  async function check(event: React.FormEvent) {
    event.preventDefault();
    if (!/^\d{6}$/.test(pin)) return setResult({ kind: 'error', message: t('Enter a six-digit PIN code.') });
    setBusy(true);
    try {
      const answer = await api.serviceability(pin);
      if (answer.supported && answer.locality) {
        areaStore.set({ pin, locality: answer.locality });
        setResult({ kind: 'yes', locality: answer.locality });
        onServed?.();
      } else setResult({ kind: 'no', areas: answer.availableAreas });
    } catch (error) {
      setResult({ kind: 'error', message: error instanceof Error ? t(error.message) : '' });
    } finally { setBusy(false); }
  }

  return (
    <form className={styles.form} onSubmit={check} noValidate>
      <label htmlFor={id}>{t('Do we deliver to you?')}</label>
      <div className={styles.row}>
        <input
          id={id} inputMode="numeric" autoComplete="postal-code" maxLength={6} placeholder={t('6-digit PIN code')} value={pin}
          aria-describedby={`${id}-result`} aria-invalid={result?.kind === 'error' || undefined}
          onChange={(event) => { setTyped(event.target.value.replace(/\D/g, '')); setResult(null); }}
        />
        <button disabled={busy}>{t(busy ? 'Checking…' : 'Check')}</button>
      </div>
      <div id={`${id}-result`} className={styles.result} role="status">
        {result?.kind === 'yes' ? <p><strong>{t('Yes, we deliver to')} {result.locality}.</strong> {showShopLink ? <Link className="textlink" href="/shop">{t('Start shopping')}</Link> : null}</p> : null}
        {result?.kind === 'no' ? <p>{t('Not there yet. We deliver to')} {result.areas.map((area) => (
          <button type="button" key={area.locality} className="textlink" onClick={() => { setTyped(area.pincode); setResult(null); }}>{area.locality} {area.pincode}</button>
        ))}</p> : null}
        {result?.kind === 'error' ? <p>{result.message}</p> : null}
      </div>
    </form>
  );
}
