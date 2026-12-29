import Image from 'next/image';
import { aisleOf } from '@/lib/aisles';

export function AisleArt({ name, className, sizes }: { name: string; className?: string; sizes: string }) {
  const { art } = aisleOf(name);
  return art ? <span className={className} aria-hidden="true"><Image src={`/aisles/${art}.webp`} alt="" fill sizes={sizes} style={{ objectFit: 'contain' }} /></span> : null;
}
