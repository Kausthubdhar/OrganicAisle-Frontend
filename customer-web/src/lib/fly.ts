'use client';

import { calm, gsap } from './motion';

/** Whichever basket is on screen: the header's on a computer, the bottom bar's on a phone. */
const visibleBasket = () => [...document.querySelectorAll<HTMLElement>('[data-basket]')].find((item) => item.getBoundingClientRect().width > 0);

/** The basket gives a little when something lands in it. */
export function landInBasket() {
  const icon = visibleBasket()?.querySelector('svg');
  if (!icon || calm()) return;
  gsap.fromTo(icon, { scaleX: 1.24, scaleY: 0.72 }, { scaleX: 1, scaleY: 1, duration: 0.9, ease: 'elastic.out(1.1, .38)', transformOrigin: '50% 100%', overwrite: true });
}

/** Tosses a copy of the product's photo off the shelf and into the basket. */
export function flyToBasket(from: Element) {
  const photo = from.closest('[data-shelf]')?.querySelector<HTMLElement>('[data-photo]'), basket = visibleBasket();
  if (!photo || !basket || calm()) return;
  const start = photo.getBoundingClientRect(), end = (basket.querySelector('svg') ?? basket).getBoundingClientRect();
  const size = Math.min(start.width, start.height, 170);

  const flyer = document.createElement('div');
  flyer.className = 'flyer';
  flyer.setAttribute('aria-hidden', 'true');
  Object.assign(flyer.style, { left: `${start.left + (start.width - size) / 2}px`, top: `${start.top + (start.height - size) / 2}px`, width: `${size}px`, height: `${size}px` });
  const copy = photo.cloneNode(true) as HTMLElement;
  copy.removeAttribute('loading');
  flyer.append(copy);
  document.body.append(flyer);

  const x = end.left + end.width / 2 - (start.left + start.width / 2), y = end.top + end.height * 0.35 - (start.top + start.height / 2);
  const time = gsap.utils.clamp(0.6, 0.95, Math.hypot(x, y) / 1100 + 0.45), middle = start.top + start.height / 2;
  const lift = Math.max(Math.min(0, y) - 70, Math.min(0, 64 - middle)); // up and over, but never off the top of the screen
  gsap.timeline({ onComplete: () => { flyer.remove(); landInBasket(); } })
    .to(flyer, { x, duration: time, ease: 'sine.in' }, 0)
    .to(flyer, { y: lift, duration: time * 0.55, ease: 'power2.out' }, 0)
    .to(flyer, { y, duration: time * 0.45, ease: 'power2.in' }, time * 0.55)
    .to(flyer, { scale: end.width / size * 0.7, rotate: x > 0 ? 200 : -200, borderRadius: '50%', duration: time, ease: 'power1.in' }, 0);
}
