import { useSyncExternalStore } from 'react';

/** A small value kept in localStorage and shared by every component that reads it. */
export function createStored<T>(key: string, initial: T, parse: (value: unknown) => T) {
  let value = initial;
  let loaded = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  const load = () => {
    try {
      const saved = localStorage.getItem(key);
      value = saved === null ? initial : parse(JSON.parse(saved));
    } catch { value = initial; }
  };
  const get = () => {
    if (!loaded && typeof window !== 'undefined') { loaded = true; load(); }
    return value;
  };
  const set = (next: T | ((current: T) => T)) => {
    value = typeof next === 'function' ? (next as (current: T) => T)(get()) : next;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: keep it in memory */ }
    notify();
  };
  const subscribe = (listener: () => void) => {
    const fromOtherTab = (event: StorageEvent) => { if (event.key === key) { load(); listener(); } };
    listeners.add(listener);
    window.addEventListener('storage', fromOtherTab);
    return () => { listeners.delete(listener); window.removeEventListener('storage', fromOtherTab); };
  };
  return { get, set, use: () => useSyncExternalStore(subscribe, get, () => initial) };
}

const noop = () => () => {};
/** False while rendering on the server and hydrating, true afterwards. */
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);
