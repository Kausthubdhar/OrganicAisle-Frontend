export type Product = {
  id: string;
  name: string;
  sourceLabel: string;
  price: number;
  unit: string;
  emoji?: string;
  imagePath?: string | null;
  category: string;
  stock: string;
  available: boolean;
};

export type ServiceArea = { locality: string; pincode: string };

export type Serviceability = {
  query: string;
  locality: string | null;
  supported: boolean;
  message: string;
  availableAreas: ServiceArea[];
};

export type Customer = { id: string; phone: string; preferredLanguage: string; analyticsConsent: boolean };

export type Address = {
  id: string;
  label: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
};

export type OrderLine = { sku: string; name: string; unit: string; quantity: number; unitPrice: number; lineTotal: number };

export type Quote = { quoteId: string; items: OrderLine[]; subtotal: number; deliveryFee: number; total: number };

export type OrderStatus = 'PENDING_VENDOR_ACCEPTANCE' | 'ACCEPTED' | 'PACKED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED' | 'REJECTED';

export type Order = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: 'NOT_COLLECTED' | 'COLLECTED';
  subtotal: number;
  deliveryFee: number;
  total: number;
  placedAt: string;
  acceptedAt: string | null;
  estimatedDeliveryAt: string | null;
  packedAt: string | null;
  outForDeliveryAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  items: OrderLine[];
};

export type BasketLine = { sku: string; quantity: number };

export type ActivityEvent =
  | { type: 'PRODUCT_VIEW' | 'BASKET_ADD' | 'BASKET_REMOVE'; sku: string }
  | { type: 'CATEGORY_SELECTED'; category: string }
  | { type: 'CHECKOUT_STARTED' };
