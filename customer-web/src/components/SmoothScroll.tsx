'use client';

import Lenis from 'lenis';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { gsap, quiet, scroller, ScrollTrigger } from '@/lib/motion';

export function SmoothScroll() {
  const path = usePathname();

  useEffect(() => {
    if (quiet()) return;
    const lenis = new Lenis({ lerp: 0.12, anchors: true });
    const tick = (time: number) => lenis.raf(time * 1000);
    scroller.lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); lenis.destroy(); scroller.lenis = null; };
  }, []);

  useEffect(() => { scroller.lenis?.resize(); ScrollTrigger.refresh(); }, [path]);

  return null;
}
