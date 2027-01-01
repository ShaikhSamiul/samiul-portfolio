import { useEffect, useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { reducedMotion } from '../lib/scroll.js';
import { useStore } from '../lib/store.js';
import { stage } from '../stage/link.js';

const LONGEST = 5000;

/**
 * A pen stroke across the name shows real progress: fonts, 3D code, first picture.
 * The page cannot scroll until `onComplete`. Slow connections are let in after five seconds.
 */
export default function Preloader({ onReveal, onComplete }) {
  const root = useRef(null);
  const status = useStore(stage, (state) => state.status);
  const progress = useStore(stage, (state) => state.progress);
  const done = useRef(false);

  const { contextSafe } = useGSAP(() => {
    gsap.fromTo('.pen-line', { scaleX: 0 }, { scaleX: 0.12, duration: 0.5, ease: 'power2.out' });
  }, { scope: root });

  // Refs are only read when the timeline runs, after rendering.
  // eslint-disable-next-line react-hooks/refs
  const finish = contextSafe(() => {
    if (done.current) return;
    done.current = true;
    const line = root.current.querySelector('.pen-line');
    if (reducedMotion()) {
      onReveal();
      onComplete();
      return;
    }
    // GSAP undoes everything that starts inside this timeline once the preloader is gone. The next frame is outside of it.
    const outside = (run) => () => requestAnimationFrame(run);
    gsap.timeline({ onComplete: outside(onComplete) })
      .to(line, { scaleX: 1, duration: 0.4, ease: 'power2.inOut', overwrite: true })
      .set(line, { transformOrigin: '100% 50%' })
      .to(line, { scaleX: 0, duration: 0.5, ease: 'power3.inOut' }, '+=0.05')
      .call(outside(onReveal), null, '-=0.42');
  });

  useEffect(() => {
    if (done.current) return;
    gsap.to(root.current.querySelector('.pen-line'), { scaleX: 0.12 + progress * 0.7, duration: 0.6, ease: 'power2.out', overwrite: true });
  }, [progress]);

  useEffect(() => { if (status !== 'loading') finish(); }, [status, finish]);
  useEffect(() => {
    const timer = setTimeout(finish, LONGEST);
    return () => clearTimeout(timer);
  }, [finish]);

  return (
    <div ref={root} className="preloader" role="status">
      <span className="sr-only">Loading</span>
      <span className="pen-line" />
    </div>
  );
}
