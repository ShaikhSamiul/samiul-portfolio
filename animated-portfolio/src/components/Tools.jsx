import { useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { tools, uses } from '../data.js';
import { breakLines, fillLine, measureLetters, roundWidth, widthAt } from '../lib/letters.js';
import { reducedMotion } from '../lib/scroll.js';

const RESTING = 84, WIDER = 34, FONT = '860 100px "Portfolio Sans"';

/** A wall of tools. Choose a project, and the ones it uses get marked and take more room in their line. */
export default function Tools() {
  const root = useRef(null), wall = useRef(null), engine = useRef(null);
  const [chosen, setChosen] = useState(uses[0].id);

  const { contextSafe } = useGSAP(() => {
    const list = wall.current, words = [...list.children], extra = words.map(() => 0);
    let rows = [], sizes = [], size = 0, width = 0, gap = 0, tall = 0, change = null;
    const draw = () => rows.forEach((row, r) => {
      let left = 0;
      fillLine(row.map((i) => sizes[i]), width - gap * (row.length - 1), row.map(() => size), row.map((i) => extra[i])).forEach((setting, k) => {
        const i = row[k], { stretch, scale } = roundWidth(sizes[i], setting);
        words[i].style.fontStretch = `${stretch}%`;
        words[i].style.transform = `translate(${left.toFixed(2)}px, ${(r * tall).toFixed(2)}px) scaleX(${scale.toFixed(4)})`;
        left += widthAt(sizes[i], setting) * size + gap;
      });
    });
    const measure = () => {
      width = list.clientWidth;
      list.style.fontSize = '';
      const style = getComputedStyle(list), base = parseFloat(style.fontSize), space = parseFloat(style.columnGap) / base;
      sizes = measureLetters(words.map((word) => word.dataset.tech), list);
      // A slightly larger or smaller font can make every line full. Take the one that fits best.
      const tries = Array.from({ length: 13 }, (_, i) => base * (0.88 + i * 0.02));
      const best = tries.map((next) => ({ next, ...breakLines(sizes, { size: next, gap: next * space, width, setting: RESTING }) })).sort((a, b) => a.cost - b.cost)[0];
      size = best.next;
      gap = size * space;
      rows = best.lines;
      list.style.fontSize = `${size}px`;
      tall = words[0].offsetHeight;
      list.style.height = `${tall * rows.length}px`;
      list.classList.add('is-set');
      draw();
    };
    const show = (id) => {
      const quiet = reducedMotion(), goals = tools.map((tool) => (id in tool.for ? WIDER : 0));
      words.forEach((word, i) => word.classList.toggle('is-used', goals[i] > 0));
      change?.kill();
      if (quiet) { extra.splice(0, extra.length, ...goals); draw(); return; }
      change = gsap.timeline({ onUpdate: draw });
      goals.forEach((goal, i) => { change.to(extra, { [i]: goal, duration: 0.75, ease: goal ? 'back.out(1.8)' : 'power3.out' }, (i % 7) * 0.035); });
    };
    engine.current = { show };
    if (document.fonts.check(FONT)) measure();
    else document.fonts.load(FONT).finally(() => { if (wall.current) { measure(); ScrollTrigger.refresh(); } });
    const watch = new ResizeObserver(() => { if (list.clientWidth !== width && width) measure(); });
    watch.observe(list);
    ScrollTrigger.create({ trigger: list, start: 'top 72%', once: true, onEnter: () => { list.classList.add('is-awake'); show(uses[0].id); } });
    return () => watch.disconnect();
  }, { scope: root });

  // eslint-disable-next-line react-hooks/refs
  const choose = contextSafe((id) => {
    setChosen(id);
    wall.current.classList.add('is-awake');
    engine.current.show(id);
  });

  return (
    <section id="tools" ref={root} tabIndex={-1} aria-labelledby="tools-title" className="gutter relative py-[clamp(5rem,11vw,9rem)]">
      <span className="window-light" style={{ top: '8%' }} aria-hidden="true" />
      <div className="relative z-30">
        <h2 id="tools-title" className="title text-title max-w-[18ch]">What I used, and what I used it for.</h2>
        <fieldset className="mt-9">
          <legend className="font-bold">Choose a project</legend>
          <div className="mt-2 flex flex-wrap gap-x-8">
            {uses.map(({ id, name }) => (
              <label key={id} className="tool-choice hover-mark">
                <input type="radio" name="use" checked={chosen === id} onChange={() => choose(id)} className="sr-only" />
                <span className="mark mark-swipe" style={chosen === id ? { '--mark': 1 } : undefined}>{name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <ul ref={wall} className="tool-wall">
          {tools.map(({ name }) => <li key={name} data-tech={name}>{name}</li>)}
        </ul>
        <dl className="tool-uses" aria-live="polite">
          {tools.filter((tool) => chosen in tool.for).map((tool) => (
            <div key={`${chosen}-${tool.name}`}>
              <dt className="font-bold">{tool.name}</dt>
              <dd>{tool.for[chosen]}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
