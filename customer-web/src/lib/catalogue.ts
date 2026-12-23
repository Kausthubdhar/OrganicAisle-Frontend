import snapshot from '@/data/catalogue.json';
import photos from '@/data/photos.json';
import type { Product } from './types';

export const sampleProducts = snapshot as Product[];
const tones = photos as Record<string, string>;

/** Web-sized copy of a product photo, plus its main colour for the loading state. */
export function photoOf(product: Pick<Product, 'imagePath'>) {
  const key = product.imagePath?.match(/\/([\w-]+)\.jpg$/)?.[1];
  return key && tones[key] ? { src: `/products/${key}.webp`, tone: tones[key] } : null;
}

export function categoriesOf(products: Product[]) {
  const groups = new Map<string, Product[]>();
  for (const product of products) groups.set(product.category, [...(groups.get(product.category) ?? []), product]);
  return [...groups].map(([name, items]) => ({ name, items }));
}

export function searchProducts(products: Product[], category: string, query: string) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return products.filter((product) => {
    if (category && product.category !== category) return false;
    const text = `${product.name} ${product.category} ${product.unit}`.toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}

/** "Mango (peddarasalu)" → "Peddarasalu"; "Brinjal Purple Long" → "Purple Long". */
export function varietyName(name: string) {
  const inside = /\((.+)\)/.exec(name)?.[1] ?? name.replace(/^(Mango|Banana|Brinjal)\s+/i, '');
  return inside.charAt(0).toUpperCase() + inside.slice(1);
}

/** Tidies names from the source sheet: "Avocado(Butter Fruit)" → "Avocado (Butter Fruit)". */
export function displayName(name: string) {
  const spaced = name.replace(/\s*\(\s*(\w)/, (_, first: string) => ` (${first.toUpperCase()}`);
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export const rupees = (value: number) => `₹${value.toLocaleString('en-IN')}`;
export const FREE_DELIVERY_FROM = 499;
export const DELIVERY_FEE = 30;
export const MAX_PACKS = 20;
