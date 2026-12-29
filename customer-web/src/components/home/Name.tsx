'use client';

import Image from 'next/image';
import { useRef } from 'react';
import { useT } from '@/lib/i18n';
import { gsap, quiet, useGSAP } from '@/lib/motion';
import styles from './Name.module.css';

/** The logo, put together piece by piece: this is where "AI" and "SLE" get explained. */
export function Name() {
  const t = useT();
  const root = useRef<HTMLElement>(null);

  useGSAP(() => {
    if (quiet()) return;
    const logo = `.${styles.logo}`;
    gsap.timeline({ scrollTrigger: { trigger: logo, start: 'top 72%' } })
      .from(`${logo} [data-part='letters']`, { yPercent: 18, opacity: 0, duration: 0.6, ease: 'power3.out' })
      .from(`${logo} [data-part='melon']`, { y: () => -innerHeight * 0.55, rotate: -160, opacity: 0, duration: 1, ease: 'bounce.out', transformOrigin: '70.200% 43%' }, 0.25)
      .from(`${logo} [data-part='carrot']`, { y: () => -innerHeight * 0.55, rotate: 120, opacity: 0, duration: 1.05, ease: 'bounce.out', transformOrigin: '77.500% 38%' }, 0.5)
      .from('dl > div', { y: 26, opacity: 0, duration: 0.6, ease: 'power3.out', stagger: 0.1 }, 0.9);
  }, { scope: root });

  return (
    <section ref={root} className={`wrap ${styles.name}`}>
      <h2 className="visually-hidden">Organica AIsle, Smart Living Experience</h2>
      <div className={styles.logo}>
        {['letters', 'melon', 'carrot'].map((part) => <Image key={part} data-part={part} src={`/brand/name-${part}.svg`} alt="" width={1225} height={228} />)}
      </div>
      <dl>
        <div><dt>ORGANICA</dt><dd>{t('Organic vegetables and fruit, checked before they’re listed.')}</dd></div>
        <div><dt><span>A</span><span>I</span></dt><dd>{t('The slice is the A and the carrot is the I.')}</dd></div>
        <div><dt>SLE</dt><dd>{t('Smart Living Experience. Put it after AI and you’re standing in the aisle.')}</dd></div>
      </dl>
    </section>
  );
}
