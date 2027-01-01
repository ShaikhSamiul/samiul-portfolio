import { useEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { fillLine, measureLetters, roundWidth, sizeFor, widthAt } from '../lib/letters.js';
import { reducedMotion } from '../lib/scroll.js';

const FLAT = 125, RESTING = 84, STACK_BELOW = 700, FONT = '900 100px "Portfolio Sans"';
/** Phones get short lines, but not when they are held sideways. */
const isNarrow = () => window.innerWidth < STACK_BELOW && window.innerHeight > window.innerWidth * 0.75;

/**
 * Text that always fills the full width. It stands up when `raised`, lies down on the way out if `folds`,
 * and its letters make room for the pointer. `lines` are used on wide screens, `narrow` on phones held upright.
 * `wind` is a store with { x, force }: letters duck where something flies over them.
 */
export default function Kinetic({ as: Tag = 'p', label, lines: wide, narrow = wide, raised, folds = false, wind = null, className = '', ...rest }) {
  const root = useRef(null);
  const [stacked, setStacked] = useState(isNarrow);
  const lines = (stacked ? narrow : wide).map((line) => [...line]);

  useEffect(() => {
    const watch = new ResizeObserver(() => setStacked(isNarrow()));
    watch.observe(root.current);
    return () => watch.disconnect();
  }, []);

  useGSAP((context, contextSafe) => {
    const box = root.current, quiet = reducedMotion();
    const rows = [...box.querySelectorAll('.name-line')].map((line) => {
      const letters = [...line.querySelectorAll('[data-letter]')], none = () => letters.map(() => 0);
      // Goals are what the pointer and the wind ask for. The other values follow them a little later.
      return { line, letters, rise: letters.map(() => (quiet ? 1 : 0)), extra: none(), low: none(), wider: none(), lower: none(), speed: none(), middles: none() };
    });
    let sizes = [], width = 0, fold = 0, ready = false;

    // Letters are placed and scaled with transforms. That is far quicker than giving each one a new font size in every frame.
    const draw = () => {
      if (!ready) return;
      rows.forEach((row, r) => {
        const count = row.letters.length;
        const heights = row.rise.map((rise, i) => {
          // On the way out, letters fold one after the other, from the end of the name.
          const down = gsap.utils.clamp(0, 1, fold * 1.5 - ((count - 1 - i) / count) * 0.5);
          return (row.flat + (row.tall - row.flat) * rise * (1 - down)) * (1 - row.low[i] * 0.5);
        });
        let left = 0;
        fillLine(sizes[r], width, heights, row.extra).forEach((setting, i) => {
          const wide = widthAt(sizes[r][i], setting) * heights[i], tall = heights[i] / row.tall, { stretch, scale } = roundWidth(sizes[r][i], setting);
          row.letters[i].style.fontStretch = `${stretch}%`;
          row.letters[i].style.transform = `translateX(${left.toFixed(2)}px) scale(${(tall * scale).toFixed(4)}, ${tall.toFixed(4)})`;
          row.middles[i] = left + wide / 2;
          left += wide;
        });
      });
    };
    const measure = () => {
      width = box.clientWidth;
      sizes = rows.map((row) => measureLetters(row.letters.map((letter) => letter.dataset.letter), box));
      // Short lines get larger letters, so that every line reaches both edges.
      rows.forEach((row, r) => {
        row.tall = sizeFor(sizes[r], width, RESTING);
        row.flat = sizeFor(sizes[r], width, FLAT);
        row.line.style.fontSize = `${row.tall.toFixed(2)}px`;
      });
      ready = true;
      box.classList.add('is-set');
      draw();
    };
    if (document.fonts.check(FONT)) measure();
    else document.fonts.load(FONT).then(contextSafe(measure), contextSafe(measure));
    const watch = new ResizeObserver(() => { if (ready && box.clientWidth !== width) measure(); });
    watch.observe(box);

    const stand = contextSafe(() => {
      const timeline = gsap.timeline({ onUpdate: draw });
      rows.forEach((row, r) => {
        const step = Math.min(0.045, 0.55 / row.letters.length);
        row.letters.forEach((_, i) => { timeline.to(row.rise, { [i]: 1, duration: 1.15, ease: 'back.out(1.9)' }, r * 0.12 + i * step); });
      });
    });
    box.stand = quiet ? draw : stand;

    if (!quiet && folds) {
      gsap.to({}, {
        // Clamped, so that the letters stand at full height until somebody scrolls.
        scrollTrigger: { trigger: box, start: 'clamp(top top+=120)', end: 'bottom top', scrub: true, onUpdate: ({ progress }) => { fold = progress; draw(); }, onRefresh: ({ progress }) => { fold = progress; draw(); } },
      });
    }

    let moving = 0, before = 0;
    const settle = (now) => {
      const seconds = Math.min(0.034, before ? (now - before) / 1000 : 0.016);
      let busy = false;
      before = now;
      for (const row of rows) row.letters.forEach((_, i) => {
        // Widths ease towards their goal. Heights hang on a spring, so letters bounce back after the wind.
        const wide = row.wider[i] - row.extra[i];
        row.extra[i] = Math.abs(wide) < 0.05 ? row.wider[i] : row.extra[i] + wide * (1 - Math.exp(-10.5 * seconds));
        row.speed[i] += ((row.lower[i] - row.low[i]) * 260 - row.speed[i] * 15) * seconds;
        row.low[i] += row.speed[i] * seconds;
        if (Math.abs(row.lower[i] - row.low[i]) < 0.002 && Math.abs(row.speed[i]) < 0.02) { row.low[i] = row.lower[i]; row.speed[i] = 0; } else busy = true;
        if (row.extra[i] !== row.wider[i]) busy = true;
      });
      draw();
      moving = busy ? requestAnimationFrame(settle) : 0;
      if (!busy) before = 0;
    };
    const wake = () => { if (!moving) moving = requestAnimationFrame(settle); };
    const near = (x, reach) => (middle) => Math.exp(-(((x - middle) / (width * reach)) ** 2));

    // Letters near the pointer get wider, and the rest move over.
    const follow = (event) => {
      if (event.pointerType === 'touch' || quiet) return;
      const x = event.clientX - box.getBoundingClientRect().left;
      for (const row of rows) {
        const line = row.line.getBoundingClientRect(), inside = event.clientY > line.top - 20 && event.clientY < line.bottom + 20;
        row.wider = row.middles.map((middle) => (inside ? 46 * near(x, 0.055)(middle) : 0));
      }
      wake();
    };
    const leave = () => { rows.forEach((row) => row.wider.fill(0)); wake(); };
    box.addEventListener('pointermove', follow);
    box.addEventListener('pointerleave', leave);
    const blow = wind?.subscribe(({ x, force }) => {
      for (const row of rows) row.lower = row.middles.map((middle) => force * near(x, 0.12)(middle));
      wake();
    });
    return () => {
      watch.disconnect();
      blow?.();
      cancelAnimationFrame(moving);
      box.removeEventListener('pointermove', follow);
      box.removeEventListener('pointerleave', leave);
    };
  }, { scope: root, dependencies: [stacked], revertOnUpdate: true });

  useEffect(() => { if (raised) root.current.stand?.(); }, [raised, stacked]);

  return (
    <Tag ref={root} className={`name cursor-default select-none ${className}`} {...rest}>
      <span className="sr-only">{label}</span>
      {lines.map((letters, row) => (
        <span key={`${lines.length}-${row}`} className="name-line" aria-hidden="true">
          {letters.map((letter, i) => <span key={i} data-letter={letter}>{letter === ' ' ? '\u00a0' : letter}</span>)}
        </span>
      ))}
    </Tag>
  );
}
