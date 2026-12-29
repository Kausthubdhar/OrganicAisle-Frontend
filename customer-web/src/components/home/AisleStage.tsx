'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useEffectEvent, useRef } from 'react';
import { MAX_PACKS, photoOf, rupees } from '@/lib/catalogue';
import { landInBasket } from '@/lib/fly';
import { useT } from '@/lib/i18n';
import { calm, gsap, onPhone, ScrollTrigger, useGSAP } from '@/lib/motion';
import { usePhone } from '@/lib/phone';
import { useShop } from '@/lib/shop';
import { PinCheck } from '../PinCheck';
import type { AisleScene } from './aisle-scene';
import styles from './AisleStage.module.css';
import type { ProduceKind } from './produce';

// What stands on the 3D shelves. `pieces` is how many hop into the basket per pack.
const shelf: Array<{ kind: ProduceKind; id: string; name: string; pieces: number }> = [
  { kind: 'melon', id: 'parampara-local-watermelon-1-kg', name: 'Watermelon', pieces: 1 },
  { kind: 'carrot', id: 'parampara-carrot-1-kg', name: 'Carrot', pieces: 2 },
  { kind: 'tomato', id: 'parampara-tomato-1-kg', name: 'Tomato', pieces: 2 },
  { kind: 'mango', id: 'parampara-mango-banginapalli-1-kg', name: 'Mango', pieces: 2 },
  { kind: 'brinjal', id: 'parampara-brinjal-purple-round-1-kg', name: 'Brinjal', pieces: 2 },
  { kind: 'capsicum', id: 'parampara-capsicum-1-kg', name: 'Capsicum', pieces: 2 },
  { kind: 'onion', id: 'parampara-onion-1-kg', name: 'Onion', pieces: 2 },
  { kind: 'chilli', id: 'parampara-green-chillies-1-kg', name: 'Chillies', pieces: 3 },
];

const stops = [
  { title: 'Checked before\nyou see it.', body: 'We verify the store first, then each product it lists. Anything that isn’t verified never reaches the shelf.' },
  { title: 'Your whole list,\none store.', body: 'Your order is never split. We find one store near you that has all of it, and show its exact prices before you order.' },
  { title: 'Pay at\nthe door.', body: 'Cash or the store’s own UPI, once the basket is in your hands. We never take payment online.' },
];
const grounds = ['#ffe3b8', '#d9edb8', '#ffd873', '#ffc9a8'];

export function AisleStage() {
  const t = useT();
  const { products, cart, add, basket, setBasketOpen } = useShop();
  const phone = usePhone();
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<AisleScene | null>(null);
  const onSale = shelf.flatMap((item) => { const product = products.find((one) => one.id === item.id); return product ? [{ ...item, product }] : []; });

  const picked = useEffectEvent((kind: ProduceKind) => { const item = onSale.find((one) => one.kind === kind); if (item) add(item.id); });
  const label = useEffectEvent(() => scene.current?.setLabels(onSale.map((item) => ({ kind: item.kind, name: t(item.name), price: rupees(item.product.price) }))));
  const labels = onSale.map((item) => `${t(item.name)}${item.product.price}`).join();
  useEffect(() => { label(); }, [labels]);

  useEffect(() => {
    if (onPhone()) return; // phones see PhoneHome and never download the 3D code
    const element = canvas.current!, stage = section.current!, still = calm();
    let gone = false, watcher: IntersectionObserver | undefined, sizer: ResizeObserver | undefined;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      scene.current?.setPointer(event.clientX / innerWidth * 2 - 1, event.clientY / innerHeight * 2 - 1);
      element.style.cursor = event.target === element && scene.current?.overCrate(event.clientX, event.clientY) ? 'pointer' : '';
    };
    const tap = (event: MouseEvent) => scene.current?.pick(event.clientX, event.clientY);

    Promise.all([import('./aisle-scene'), document.fonts.ready]).then(([{ createAisleScene }]) => {
      if (gone) return;
      const made = createAisleScene(element, { still, onPick: (kind) => picked(kind), onLand: landInBasket });
      scene.current = made;
      const fit = () => {
        // Leaving the page removes these elements before the observer is disconnected.
        if (!element.isConnected) return;
        const height = element.clientHeight || 1;
        const bottom = (item: HTMLElement) => (item.offsetTop + item.offsetHeight) / height;
        made.resize({
          copy: [...stage.querySelectorAll<HTMLElement>('[data-copy]')].map((item) => (still ? 0.42 : bottom(item))),
          tray: stage.querySelector<HTMLElement>('[data-tray]')!.offsetTop / height - 0.012,
          floor: stage.querySelector<HTMLElement>('[data-floor]')!.offsetTop / height,
        });
      };
      made.setGround(stage.style.getPropertyValue('--ground') || grounds[0]);
      made.setProgress(Number(stage.dataset.at ?? 0));
      label();
      fit();
      sizer = new ResizeObserver(fit);
      sizer.observe(element);
      stage.querySelectorAll('[data-copy], [data-tray]').forEach((item) => sizer!.observe(item));
      // A first few things hop in, which shows what the shelves are for.
      (['melon', 'mango', 'tomato', 'capsicum', 'onion', 'tomato', 'brinjal', 'carrot'] as const).forEach((kind) => made.toss(kind, 1));
      if (still) made.refresh();
      watcher = new IntersectionObserver(([entry]) => made.setRunning(entry.isIntersecting));
      watcher.observe(element);
      addEventListener('pointermove', move, { passive: true });
      element.addEventListener('click', tap);
      element.dataset.ready = '';
    }).catch(() => { /* No WebGL: the copy, prices and basket still work. */ });

    return () => {
      gone = true;
      watcher?.disconnect(); sizer?.disconnect();
      removeEventListener('pointermove', move);
      element.removeEventListener('click', tap);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [phone]);

  useGSAP(() => {
    if (onPhone()) return;
    const root = document.documentElement, stage = section.current!;
    const enter = () => { root.dataset.scene = ''; }, leave = () => { delete root.dataset.scene; };
    const end = calm() ? stage.querySelector('[data-panel]') : stage;
    const over = ScrollTrigger.create({ trigger: end, start: 'top top', end: 'bottom top+=80', onLeave: leave, onEnterBack: enter });
    if (over.progress === 1) leave(); else enter();
    if (calm()) return leave;

    const panels = gsap.utils.toArray<HTMLElement>('[data-panel]', stage), tint = gsap.utils.interpolate(grounds);
    const show = (progress: number) => {
      const at = progress * 3, ground = tint(progress);
      stage.dataset.at = String(at);
      stage.style.setProperty('--ground', ground);
      scene.current?.setGround(ground);
      scene.current?.setProgress(at);
      panels.forEach((panel, i) => { panel.dataset.on = String(Math.abs(at - i) < 0.36 || (i === 3 && at > 2.64)); });
    };
    const walk = ScrollTrigger.create({ trigger: stage, start: 'top top', end: 'bottom bottom', onUpdate: (self) => show(self.progress), onRefresh: (self) => show(self.progress) });
    show(walk.progress);
    return leave;
  }, { scope: section, dependencies: [phone], revertOnUpdate: true });

  return (
    <section ref={section} className={styles.stage}>
      <div className={styles.sticky}>
        <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
        <span data-floor className={styles.floor} />

        <div className={`${styles.panel} ${styles.hero}`} data-panel data-on="true">
          <div className={styles.copy} data-copy>
            <h1>{t('Walk the aisle.\nFill the basket.')}</h1>
            <div>
              <p>{t('Verified organic vegetables and fruit from one store near you, packed after you order.')}</p>
              <div className={styles.pin}><PinCheck /></div>
              <Link className={`textlink ${styles.pinLink}`} href="/shop">{t('Do we deliver to you?')}</Link>
            </div>
          </div>

          <div className={styles.tray} data-tray>
            <p id="tray-title">{t('Take something off the shelf')}</p>
            <ul aria-labelledby="tray-title" data-lenis-prevent-horizontal>
              {onSale.map(({ kind, id, name, pieces, product }) => {
                const photo = photoOf(product), count = cart[id] ?? 0;
                return (
                  <li key={id}>
                    <button disabled={count >= MAX_PACKS} onClick={() => { add(id); scene.current?.toss(kind, pieces); }} aria-label={`${t('Add to basket')}: ${t(name)}, ${rupees(product.price)} / ${product.unit}`}>
                      <i>{photo ? <Image src={photo.src} alt="" fill sizes="96px" /> : null}</i>
                      <span>{t(name)}<small>{rupees(product.price)} / {product.unit}</small></span>
                      {count ? <b key={count}>{count}</b> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className={styles.go}>
              <p aria-live="polite">{basket.count ? rupees(basket.subtotal) : ''}</p>
              {basket.count ? <button className="button" onClick={() => setBasketOpen(true)}>{t('See your basket')}</button> : <Link className="button" href="/shop">{t('Browse the shop')}</Link>}
            </div>
          </div>
        </div>

        {stops.map((stop, i) => (
          <div key={stop.title} className={`${styles.panel} ${styles.stop}`} data-panel data-on="false" data-index={i + 1}>
            <div className={styles.copy} data-copy>
              <h2>{t(stop.title)}</h2>
              <div><p>{t(stop.body)}</p></div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
