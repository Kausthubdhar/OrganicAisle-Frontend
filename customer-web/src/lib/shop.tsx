'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from './api';
import { MAX_PACKS, sampleProducts } from './catalogue';
import { useDocumentLanguage } from './i18n';
import { createStored } from './store';
import type { ActivityEvent, Customer, Product } from './types';

type Area = { pin: string; locality: string };
type Catalogue = { pin: string | null; products: Product[]; state: 'loading' | 'live' | 'sample' };

export const areaStore = createStored<Area | null>('organica.web.area', null, (value) => {
  const area = value as Area | null;
  return area && /^\d{6}$/.test(area.pin) && typeof area.locality === 'string' ? area : null;
});

export const cartStore = createStored<Record<string, number>>('organica.web.cart', {}, (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([, quantity]) => Number.isInteger(quantity) && quantity > 0 && quantity <= MAX_PACKS)) as Record<string, number>;
});

function useShopState() {
  useDocumentLanguage();
  const area = areaStore.use();
  const cart = cartStore.use();
  const pin = area?.pin ?? '';
  const [catalogue, setCatalogue] = useState<Catalogue>({ pin: null, products: sampleProducts, state: 'loading' });
  const [customer, setCustomer] = useState<Customer | null | undefined>(undefined);
  const [basketOpen, setBasketOpen] = useState(false);

  useEffect(() => {
    let current = true;
    api.products(pin).then(
      (products) => { if (current) setCatalogue({ pin, products: products.filter((item) => item.available), state: 'live' }); },
      () => { if (current) setCatalogue({ pin, products: sampleProducts, state: 'sample' }); },
    );
    return () => { current = false; };
  }, [pin]);

  useEffect(() => {
    api.me().then(setCustomer, () => setCustomer(null));
  }, []);

  const consent = customer?.analyticsConsent ?? false;
  const track = useCallback((event: ActivityEvent) => {
    if (consent) api.track(event).catch(() => {});
  }, [consent]);

  const add = useCallback((id: string, amount = 1) => {
    cartStore.set((items) => {
      const next = Math.min(MAX_PACKS, Math.max(0, (items[id] ?? 0) + amount));
      const rest = Object.fromEntries(Object.entries(items).filter(([key]) => key !== id));
      return next ? { ...items, [id]: next } : rest;
    });
    track({ type: amount > 0 ? 'BASKET_ADD' : 'BASKET_REMOVE', sku: id });
  }, [track]);

  const { products } = catalogue;
  const basket = useMemo(() => {
    const byId = new Map(products.map((product) => [product.id, product]));
    const known = new Map(sampleProducts.map((product) => [product.id, product]));
    const lines = Object.entries(cart).flatMap(([id, quantity]) => {
      const product = byId.get(id);
      return product ? [{ product, quantity }] : [];
    });
    const missing = Object.keys(cart).filter((id) => !byId.has(id)).map((id) => ({ id, name: known.get(id)?.name ?? id }));
    return {
      lines, missing,
      count: lines.reduce((sum, line) => sum + line.quantity, 0),
      subtotal: lines.reduce((sum, line) => sum + line.quantity * line.product.price, 0),
      items: lines.map((line) => ({ sku: line.product.id, quantity: line.quantity })).sort((a, b) => a.sku.localeCompare(b.sku)),
    };
  }, [cart, products]);

  /** Drops the session when the server says it has ended. */
  const noteError = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) setCustomer(null);
    return error instanceof Error ? error.message : 'Could not complete this request.';
  }, []);

  return {
    area, products, cart, basket, customer, basketOpen,
    catalogueState: catalogue.pin === pin ? catalogue.state : 'loading' as const,
    setCustomer, setBasketOpen, add, track, noteError,
  };
}

const ShopContext = createContext<ReturnType<typeof useShopState> | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  return <ShopContext.Provider value={useShopState()}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const shop = useContext(ShopContext);
  if (!shop) throw new Error('useShop must be used inside ShopProvider.');
  return shop;
}
