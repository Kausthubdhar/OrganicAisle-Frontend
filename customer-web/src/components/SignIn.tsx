'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import styles from './SignIn.module.css';

export function SignIn() {
  const t = useT();
  const { setCustomer } = useShop();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState<{ developmentCode?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!sent && !/^[6-9]\d{9}$/.test(phone)) return setError('Enter a 10-digit mobile number.');
    if (sent && !/^\d{6}$/.test(code)) return setError('Enter the six-digit code.');
    setBusy(true); setError('');
    try {
      if (sent) setCustomer(await api.signIn(phone, code));
      else setSent(await api.requestCode(phone));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not verify your code.');
    } finally { setBusy(false); }
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {!sent ? (
        <div className="field">
          <label htmlFor="phone">{t('Mobile number')}</label>
          <input id="phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone} placeholder={t('10-digit mobile number')} aria-describedby="signin-note" onChange={(event) => setPhone(event.target.value.replace(/\D/g, ''))} />
        </div>
      ) : (
        <div className="field">
          <label htmlFor="code">{t('Six-digit code')}</label>
          <input key="code" id="code" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} aria-describedby="signin-note" onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} />
        </div>
      )}
      <p id="signin-note">
        {sent ? <>+91 {phone} <button type="button" className="textlink" onClick={() => { setSent(null); setCode(''); setError(''); }}>{t('Use a different number')}</button></> : t('No password needed. Your number stays private.')}
      </p>
      {sent?.developmentCode ? <p className={styles.dev}>{t('DEVELOPMENT TEST CODE')}: <strong>{sent.developmentCode}</strong></p> : null}
      {error ? <p className="error" role="alert">{t(error)}</p> : null}
      <button className="button" disabled={busy}>{t(sent ? (busy ? 'Verifying…' : 'Verify and continue') : (busy ? 'Sending code…' : 'Send code'))}</button>
    </form>
  );
}
