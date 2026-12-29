import type { ActivityEvent, Address, BasketLine, Customer, Order, Product, Quote, Serviceability } from './types';

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
  /** The request may or may not have been handled: we never got an answer. */
  get unreachable() { return this.status === 0 || this.status === 503; }
}

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      signal: AbortSignal.timeout(12_000),
      ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError('Organica AIsle can’t be reached right now. Please try again in a moment.', 0);
  }
  const payload = await response.json().catch(() => ({})) as T;
  if (!response.ok) {
    const reason = (payload as { message?: string | string[] } | null)?.message;
    const message = Array.isArray(reason) ? reason[0] : reason;
    throw new ApiError(message || 'Could not complete this request.', response.status);
  }
  return payload;
}

const organica = <T>(path: string, method?: string, body?: unknown) => call<T>(`/api/organica/${path}`, method, body);

export const api = {
  products: (pin: string) => organica<Product[]>(`catalog/products?locality=${encodeURIComponent(pin)}`),
  serviceability: (pin: string) => organica<Serviceability>(`serviceability/check?locality=${encodeURIComponent(pin)}`),
  requestCode: (phone: string) => organica<{ developmentCode?: string }>('auth/customer/otp/request', 'POST', { phone }),
  signIn: (phone: string, code: string) => call<Customer>('/api/session', 'POST', { phone, code }),
  signOut: () => call('/api/session', 'DELETE'),
  me: () => call<Customer | null>('/api/session'),
  privacy: (analyticsConsent: boolean) => organica<Customer>('auth/customer/privacy', 'PATCH', { analyticsConsent }),
  addresses: () => organica<Address[]>('customer/addresses'),
  addAddress: (address: Partial<Address>) => organica<Address>('customer/addresses', 'POST', address),
  quote: (addressId: string, items: BasketLine[]) => organica<Quote>('customer/orders/quote', 'POST', { addressId, items }),
  placeOrder: (addressId: string, items: BasketLine[], quoteId: string) => organica<Order>('customer/orders', 'POST', { addressId, items, quoteId }),
  orders: () => organica<Order[]>('customer/orders'),
  cancelOrder: (id: string) => organica<Order>(`customer/orders/${encodeURIComponent(id)}/cancel`, 'POST', {}),
  track: (event: ActivityEvent) => organica('customer/analytics/events', 'POST', event),
};
