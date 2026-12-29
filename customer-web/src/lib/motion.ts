'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export { gsap, ScrollTrigger, useGSAP };
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Small screens, and phones turned sideways. Matches the media query in PhoneHome.module.css. */
export const PHONE = '(max-width: 760px), (pointer: coarse) and (max-height: 500px)';
export const onPhone = () => window.matchMedia(PHONE).matches;
/** Phones get still pages, like anyone who asks for less motion. */
export const quiet = () => calm() || onPhone();
export const scroller: { lenis: Lenis | null } = { lenis: null };
