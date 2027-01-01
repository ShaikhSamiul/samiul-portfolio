import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { reducedMotion } from '../lib/scroll.js';

/** Says in one sentence what the next three sections are. The pen follows your scrolling. */
export default function Work() {
  const root = useRef(null);
  useGSAP(() => {
    if (reducedMotion()) { gsap.set('.mark', { '--mark': 1 }); return; }
    gsap.to('.mark', { '--mark': 1, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top 45%', end: 'center 42%', scrub: 0.4 } });
  }, { scope: root });
  return (
    <section id="work" ref={root} data-ground="sky" tabIndex={-1} aria-labelledby="work-title" className="gutter relative bg-sky pt-[16svh] pb-[24svh]">
      <h2 id="work-title" className="title relative z-30 max-w-[15ch] text-[clamp(2.75rem,7.1vw,7rem)]">
        Each of these three web apps had <span className="mark">one part that was hard to get right.</span> You can try those parts here.
      </h2>
    </section>
  );
}
