import Image from 'next/image';
import { displayName, photoOf } from '@/lib/catalogue';
import type { Product } from '@/lib/types';
import styles from './Photo.module.css';

const inks = ['--leaf-deep', '--red-deep', '--ink'];

/** A product photo, or a name plate in a produce colour when there isn't one. */
export function Photo({ product, sizes, eager }: { product: Product; sizes: string; eager?: boolean }) {
  const photo = photoOf(product);
  if (!photo) {
    return <span className={styles.plate} data-photo aria-hidden="true" style={{ background: `var(${inks[product.name.length % inks.length]})` }}><b data-long={product.name.length > 18 || undefined}>{displayName(product.name).replace(/[()]/g, '')}</b></span>;
  }
  return <Image className={styles.photo} data-photo src={photo.src} alt="" fill sizes={sizes} loading={eager ? 'eager' : 'lazy'} style={{ backgroundColor: photo.tone }} />;
}
