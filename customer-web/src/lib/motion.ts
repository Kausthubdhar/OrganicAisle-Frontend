'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export { gsap, ScrollTrigger, useGSAP };
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const scroller: { lenis: Lenis | null } = { lenis: null };
