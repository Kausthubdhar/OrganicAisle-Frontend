'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { displayName, photoOf, rupees, sampleProducts } from '@/lib/catalogue';
import { useT } from '@/lib/i18n';
import { calm, gsap, ScrollTrigger, useGSAP } from '@/lib/motion';
import { useShop } from '@/lib/shop';
import { PinCheck } from '../PinCheck';
import type { ProduceKind } from './produce';
import type { ScaleScene } from './scale-scene';
import styles from './ScaleStage.module.css';

// Each tap adds one 1 kg pack; `pieces` is how many fall onto the pan.
const tray: Array<{ kind: ProduceKind; id: string; pieces: number }> = [
  { kind: 'tomato', id: 'parampara-tomato-1-kg', pieces: 4 },
  { kind: 'brinjal', id: 'parampara-brinjal-purple-round-1-kg', pieces: 3 },
  { kind: 'mango', id: 'parampara-mango-banginapalli-1-kg', pieces: 3 },
  { kind: 'onion', id: 'parampara-onion-1-kg', pieces: 4 },
  { kind: 'carrot', id: 'parampara-carrot-1-kg', pieces: 4 },
  { kind: 'chilli', id: 'parampara-green-chillies-1-kg', pieces: 6 },
  { kind: 'capsicum', id: 'parampara-capsicum-1-kg', pieces: 3 },
];
const PAN_LIMIT = 8;
const opening = { 'parampara-brinjal-purple-round-1-kg': 1, 'parampara-mango-banginapalli-1-kg': 1, 'parampara-tomato-1-kg': 1 };

const scenes = [
  { title: 'Checked before\nyou see it.', body: 'We verify the store first, then each product it lists. Anything that isn’t verified never reaches the shelf.' },
  { title: 'Your whole list,\none store.', body: 'Your order is never split. We find one store near you that has all of it, and show its exact prices before you order.' },
  { title: 'Pay at\nthe door.', body: 'Cash or the store’s own UPI, once the crate is in your hands. We never take payment online.' },
];
const grounds = ['--mango', '--leaf', '--rice', '--brinjal'];

export function ScaleStage() {
  const t = useT();
  const { products, add } = useShop();
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lead = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLDivElement>(null);
  const scale = useRef<ScaleScene | null>(null);
  const [pan, setPan] = useState<Record<string, number>>(opening);
  const [added, setAdded] = useState(false);

  const price = (id: string) => (products.find((item) => item.id === id) ?? sampleProducts.find((item) => item.id === id))!;
  const kilos = Object.values(pan).reduce((sum, count) => sum + count, 0);
  const total = Object.entries(pan).reduce((sum, [id, count]) => sum + price(id).price * count, 0);

  useEffect(() => {
    const element = canvas.current!, copy = lead.current!, base = counter.current!, still = calm();
    let gone = false, watcher: IntersectionObserver | undefined, sizer: ResizeObserver | undefined;
    const move = (event: PointerEvent) => scale.current?.setPointer(event.clientX / innerWidth * 2 - 1, event.clientY / innerHeight * 2 - 1);

    Promise.all([import('./scale-scene'), document.fonts.ready]).then(([{ createScaleScene }]) => {
      if (gone) return;
      const scene = createScaleScene(element, still);
      scale.current = scene;
      const fit = () => {
        // Leaving the page removes these elements before the observer is disconnected.
        if (!element.isConnected) return;
        const height = element.clientHeight || 1;
        scene.resize((copy.offsetTop + copy.offsetHeight + 14) / height, (base.offsetTop - 10) / height);
      };
      fit();
      tray.filter((item) => item.id in opening).forEach((item) => scene.drop(item.kind, item.pieces, 1));
      sizer = new ResizeObserver(fit);
      sizer.observe(element);
      sizer.observe(copy);
      watcher = new IntersectionObserver(([entry]) => scene.setRunning(entry.isIntersecting));
      watcher.observe(element);
      addEventListener('pointermove', move, { passive: true });
      element.dataset.ready = '';
    }).catch(() => { /* No WebGL: the copy, prices and basket still work. */ });

    return () => {
      gone = true;
      watcher?.disconnect(); sizer?.disconnect();
      removeEventListener('pointermove', move);
      scale.current?.dispose();
      scale.current = null;
    };
  }, []);

  useGSAP(() => {
    const root = document.documentElement, stage = section.current!;
    const paint = (value: string) => { if (root.dataset.scene !== value) root.dataset.scene = value; };
    const leave = () => { delete root.dataset.scene; };
    if (calm()) {
      paint('0');
      ScrollTrigger.create({ trigger: stage.querySelector('[data-panel]'), start: 'top top', end: 'bottom top+=72', onEnter: () => paint('0'), onEnterBack: () => paint('0'), onLeave: leave });
      return leave;
    }
    const panels = gsap.utils.toArray<HTMLElement>('[data-panel]', stage);
    const show = (progress: number) => {
      const at = progress * 3;
      scale.current?.setProgress(at);
      const nearest = Math.round(at);
      stage.style.setProperty('--ground', `var(${grounds[nearest]})`);
      paint(String(nearest));
      panels.forEach((panel, i) => { panel.dataset.on = String(Math.abs(at - i) < 0.36 || (i === 3 && at > 2.64)); });
    };
    const trigger = ScrollTrigger.create({
      trigger: stage, start: 'top top', end: 'bottom bottom',
      onUpdate: (self) => show(self.progress), onRefresh: (self) => show(self.progress),
    });
    const after = ScrollTrigger.create({ trigger: stage, start: 'top top', end: 'bottom top+=72', onLeave: leave, onEnterBack: () => paint('3') });
    show(trigger.progress);
    if (after.progress === 1) leave();
    return leave;
  }, { scope: section });

  function drop(item: (typeof tray)[number]) {
    if (kilos >= PAN_LIMIT) return;
    setAdded(false);
    setPan((current) => ({ ...current, [item.id]: (current[item.id] ?? 0) + 1 }));
    scale.current?.drop(item.kind, item.pieces, 1);
  }

  return (
    <section ref={section} className={styles.stage}>
      <div className={styles.sticky}>
        <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />

        <div className={`${styles.panel} ${styles.hero}`} data-panel data-on="true">
          <div ref={lead} className={styles.lead}>
            <h1>{t('Good food,\ngrown closer.')}</h1>
            <p>{t('Verified organic vegetables and fruit from one store near you, packed after you order.')}</p>
            <div className={styles.pin}><PinCheck /></div>
            <Link className={`textlink ${styles.pinLink}`} href="/shop">{t('Do we deliver to you?')}</Link>
          </div>

          <div ref={counter} className={styles.counter}>
            <div className={styles.shelf}>
            <p id="tray-title">{t('Drop something on the scale')}</p>
            <ul className={styles.tray} aria-labelledby="tray-title">
              {tray.map((item) => {
                const product = price(item.id), photo = photoOf(product);
                return (
                  <li key={item.id}>
                    <button onClick={() => drop(item)} disabled={kilos >= PAN_LIMIT}>
                      {photo ? <i><Image src={photo.src} alt="" fill sizes="96px" /></i> : null}
                      <span>{displayName(product.name)}</span>
                      <small>{rupees(product.price)} / {product.unit}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
            </div>
            <div className={styles.tally}>
              <p aria-live="polite"><strong>{kilos} kg</strong><strong>{rupees(total)}</strong></p>
              <button className="button" disabled={!kilos} onClick={() => { Object.entries(pan).forEach(([id, count]) => add(id, count)); setAdded(true); }}>
                {t(added ? 'Added to your basket' : 'Add to basket')}
              </button>
              <button className="textlink" disabled={!kilos} onClick={() => { scale.current?.clear(); setPan({}); setAdded(false); }}>{t(kilos >= PAN_LIMIT ? 'The pan is full' : 'Empty the pan')}</button>
            </div>
          </div>
        </div>

        {scenes.map((scene, i) => (
          <div key={scene.title} className={`${styles.panel} ${styles.scene}`} data-panel data-on="false" data-index={i + 1}>
            <h2>{t(scene.title)}</h2>
            <p>{t(scene.body)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
