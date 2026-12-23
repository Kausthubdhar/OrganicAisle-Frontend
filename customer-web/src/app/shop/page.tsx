import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ShopFloor } from '@/components/ShopFloor';

export const metadata: Metadata = { title: 'Shop', description: 'Organic leafy greens, vegetables, roots and fruit from verified stores near you.' };

export default function ShopPage() {
  return <Suspense><ShopFloor /></Suspense>;
}
