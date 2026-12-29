import { useSyncExternalStore } from 'react';
import { onPhone, PHONE } from './motion';

const subscribe = (listener: () => void) => {
  const query = window.matchMedia(PHONE);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};

/** Re-renders when a window is resized, or a phone turned, across the phone boundary. */
export const usePhone = () => useSyncExternalStore(subscribe, onPhone, () => false);
