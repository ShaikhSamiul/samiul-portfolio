import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { HOURS, hourAt, lightAt, shadowOf, toCss } from '../lib/day.js';
import { day } from '../stage/link.js';

/** Sets styles, but only to new values. Most steps change nothing that anybody could see, and each change makes the browser work out the styles again. */
function createWriter() {
  const written = new Map();
  return (element, values) => {
    const known = written.get(element) ?? written.set(element, {}).get(element);
    for (const [name, value] of Object.entries(values)) {
      if (known[name] === value) continue;
      known[name] = value;
      element.style.setProperty(name, value);
    }
  };
}

/** The ground under the whole page. While you scroll from noon to evening, its colour changes and every shadow on it turns. */
export default function Daylight() {
  const ground = useRef(null);

  useEffect(() => {
    const find = (name) => [...document.querySelectorAll(name)];
    const surfaces = [ground.current, ...find('[data-daylight]')], things = find('[data-height], .window-light, .sunset'), nav = document.querySelector('.nav'), bar = document.querySelector('meta[name="theme-color"]');
    const write = createWriter(), rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    let stops = [], spans = [], stale = true, rest = 0;

    const measure = () => {
      const from = window.scrollY, last = document.documentElement.scrollHeight - window.innerHeight;
      stops = Object.entries(HOURS).map(([id, hour]) => {
        const section = document.getElementById(id);
        return { hour, y: Math.min(last, section.getBoundingClientRect().top + from - parseFloat(getComputedStyle(section).scrollMarginTop)) };
      });
      // From here to there, a thing is in the window or near it.
      spans = things.map((thing) => { const { top, bottom } = thing.getBoundingClientRect(); return [top + from - window.innerHeight * 1.25, bottom + from + window.innerHeight * 0.75]; });
      stale = true;
    };
    /** What the light does to one thing on the ground. */
    const show = (thing, { lit, shade, depth }, [x, y], hour) => {
      if (thing.dataset.height) {
        const high = Number(thing.dataset.height) * rem;
        write(thing, { '--shadow-x': `${Math.round(x * high)}px`, '--shadow-y': `${Math.round(y * high)}px`, '--shade': toCss(shade, depth) });
      } else if (thing.matches('.sunset')) {
        write(thing, { transform: `translateY(${(16 - Math.min(1, Math.max(0, (hour - 18) / 0.7)) * 16).toFixed(2)}vh)` });
      } else {
        // An upright window of a house is laid on the ground like a shadow.
        write(thing, { transform: `translate(${(x * 16).toFixed(1)}%, ${(y * 17.8).toFixed(1)}%) matrix(${x.toFixed(3)}, ${y.toFixed(3)}, 0, 1, 0, 0)`, '--lit': toCss(lit) });
      }
    };
    const follow = () => {
      // A step is about four pixels of scrolling. Nobody sees less.
      const scroll = window.scrollY, hour = Math.round(hourAt(scroll, stops) * 500) / 500;
      if (!stale && hour === day.get().hour) return;
      stale = false;
      day.set({ hour });
      const light = lightAt(hour), color = toCss(light.ground), shadow = shadowOf(light);
      for (const surface of surfaces) write(surface, { '--ground': color });
      // What is far away can wait until you come closer.
      things.forEach((thing, i) => { if (scroll > spans[i][0] && scroll < spans[i][1]) show(thing, light, shadow, hour); });
      // What shows when a phone pulls the page past its end, and the bar of its browser. Changing that redraws everything, so it waits until the page rests.
      clearTimeout(rest);
      rest = setTimeout(() => {
        const here = nav.dataset.over ? getComputedStyle(nav).backgroundColor : color;
        document.documentElement.style.backgroundColor = here;
        bar.content = here;
      }, 250);
    };

    measure();
    follow();
    gsap.ticker.add(follow, false, true);
    ScrollTrigger.addEventListener('refresh', measure);
    const watch = new ResizeObserver(measure);
    watch.observe(document.body);
    return () => {
      gsap.ticker.remove(follow);
      ScrollTrigger.removeEventListener('refresh', measure);
      watch.disconnect();
      clearTimeout(rest);
    };
  }, []);

  return <div ref={ground} className="daylight" aria-hidden="true" />;
}
