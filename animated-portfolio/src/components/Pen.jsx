import { useImperativeHandle, useRef } from 'react';
import gsap from 'gsap';
import { linesOf, strokePath } from '../lib/strokes.js';
import { reducedMotion } from '../lib/scroll.js';

const SVG = 'http://www.w3.org/2000/svg';
let next = 0;

/**
 * A highlighter that marks lines inside its frame. The strokes lie under the text, the pen above everything.
 * `ref.mark(elements)` returns a GSAP timeline, so callers can put strokes and words in order.
 */
export default function Pen({ ref, frame }) {
  const layer = useRef(null), pen = useRef(null), marks = useRef([]);

  useImperativeHandle(ref, () => {
    const place = (mark) => {
      const lines = linesOf(mark.elements, frame.current);
      mark.paths.forEach((path, i) => {
        const line = lines[i];
        if (!line) { path.removeAttribute('d'); return; }
        path.setAttribute('d', strokePath(line, mark.seed + i * 7));
        const clip = path.clip;
        clip.setAttribute('x', line.left - 12);
        clip.setAttribute('y', line.top - 10);
        clip.setAttribute('height', line.height + 20);
        clip.dataset.full = line.right - line.left + 24;
        clip.setAttribute('width', clip.dataset.full * (path.drawn ?? 1));
      });
      return lines;
    };

    return {
      /** Marks each group of elements with one stroke per line. */
      mark(elements, { speed = 1150, id } = {}) {
        const timeline = gsap.timeline(), mark = { id, elements: [elements].flat(), paths: [], seed: next += 3 };
        const lines = linesOf(mark.elements, frame.current), quiet = reducedMotion();
        const defs = layer.current.querySelector('defs');
        lines.forEach((_, i) => {
          const path = document.createElementNS(SVG, 'path'), clipPath = document.createElementNS(SVG, 'clipPath'), clip = document.createElementNS(SVG, 'rect');
          clipPath.id = `pen-${mark.seed}-${i}`;
          clipPath.append(clip);
          defs.append(clipPath);
          path.setAttribute('clip-path', `url(#${clipPath.id})`);
          path.clip = clip;
          // On yellow paper the pen is white.
          if (mark.elements[0].closest('[data-ground="marker"]')) path.style.fill = '#fff';
          path.drawn = quiet ? 1 : 0;
          layer.current.append(path);
          mark.paths.push(path);
        });
        marks.current.push(mark);
        place(mark);
        if (quiet) return timeline;
        const tip = pen.current, lift = tip.querySelector('.pen-body'), shade = tip.querySelector('.pen-shade');
        // The pen comes in from the right, held above the paper.
        if (Number(gsap.getProperty(tip, 'opacity')) === 0) {
          gsap.set(tip, { x: frame.current.clientWidth + 90, y: (lines[0]?.top ?? 0) - 130 });
          gsap.set(lift, { x: 12, y: -26 });
          gsap.set(shade, { x: 34, y: 26, opacity: 0.4 });
        }
        lines.forEach((line, i) => {
          const path = mark.paths[i], y = line.top + line.height * 0.6, length = line.right - line.left;
          const away = i === 0 ? 0.42 : 0.17;
          timeline
            .to(tip, { x: line.left, y, autoAlpha: 1, duration: away, ease: 'power2.inOut' })
            .to(lift, { x: 0, y: 0, duration: away, ease: 'power2.in' }, '<')
            .to(shade, { x: 0, y: 0, opacity: 1, duration: away, ease: 'power2.in' }, '<')
            .to(tip, { x: line.right, duration: Math.max(0.12, length / speed), ease: 'power1.inOut' })
            .to(path, {
              drawn: 1, duration: Math.max(0.12, length / speed), ease: 'power1.inOut',
              onUpdate() { path.clip.setAttribute('width', path.clip.dataset.full * path.drawn); },
            }, '<')
            .to(lift, { x: 5, y: -9, duration: 0.09, ease: 'power2.out' })
            .to(shade, { x: 12, y: 9, opacity: 0.7, duration: 0.09, ease: 'power2.out' }, '<');
        });
        return timeline;
      },
      /** Takes the pen out of the picture. The strokes stay. */
      putAway() {
        return gsap.to(pen.current, { x: '+=150', y: '+=60', autoAlpha: 0, duration: 0.45, ease: 'power2.in' });
      },
      clear() {
        gsap.killTweensOf([pen.current, ...pen.current.children]);
        const old = marks.current;
        marks.current = [];
        for (const { paths } of old) for (const path of paths) {
          gsap.killTweensOf(path);
          gsap.to(path, { opacity: 0, duration: reducedMotion() ? 0 : 0.18, onComplete() { path.clip.parentNode?.remove(); path.remove(); } });
        }
      },
      /** Puts the strokes back on their lines after the text has moved. */
      refresh() { marks.current.forEach(place); },
      /** Makes the strokes of one sentence stand out. */
      focus(id) { for (const mark of marks.current) mark.paths.forEach((path) => path.classList.toggle('is-quiet', Boolean(id) && mark.id !== id)); },
      element: pen.current,
    };
  }, [frame]);

  return (
    <>
      <svg ref={layer} className="pen-strokes" aria-hidden="true"><defs /></svg>
      <span ref={pen} className="pen" aria-hidden="true">
        <img src="/stills/pen-shadow.webp" alt="" className="pen-shade" />
        <img src="/stills/pen.webp" alt="" className="pen-body" />
      </span>
    </>
  );
}
