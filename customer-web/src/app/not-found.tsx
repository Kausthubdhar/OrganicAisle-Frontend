import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="wrap" style={{ minHeight: '70svh', display: 'grid', alignContent: 'center', justifyItems: 'start', gap: 28 }}>
      <h1 style={{ fontSize: 'clamp(2.6rem, 6.6vw, 6.8rem)' }}>This page isn’t on the shelf.</h1>
      <Link className="button" href="/shop">Back to the shop</Link>
    </div>
  );
}
