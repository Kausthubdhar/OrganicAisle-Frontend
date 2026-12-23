import type { Metadata } from 'next';
import { ProductView } from '@/components/ProductView';
import { displayName, sampleProducts } from '@/lib/catalogue';

export async function generateMetadata({ params }: PageProps<'/shop/[id]'>): Promise<Metadata> {
  const { id } = await params;
  const product = sampleProducts.find((item) => item.id === id);
  return { title: product ? displayName(product.name) : 'Shop' };
}

export default async function ProductPage({ params }: PageProps<'/shop/[id]'>) {
  return <ProductView id={(await params).id} />;
}
