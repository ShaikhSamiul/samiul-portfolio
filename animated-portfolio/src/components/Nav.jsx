import { useEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { person } from '../data.js';
import { followLink, goTo, reducedMotion } from '../lib/scroll.js';
import { useStore } from '../lib/store.js';
import { bench, curtain, stage } from '../stage/link.js';

const LINKS = [['work', 'Work'], ['tools', 'Tools'], ['about', 'About'], ['contact', 'Contact']];
/** Which menu entry each section belongs to. */
const BELONGS = { work: 'work', 'document-analyzer': 'work', 'seat-booking': 'work', 'computer-shop': 'work', tools: 'tools', about: 'about', contact: 'contact' };

/** Sections with a ground of their own. Everywhere else it has the colour of the day. */
const GROUNDS = { 'seat-booking': 'wine', contact: 'sunset' };

/** Takes on the colour of the section behind it, steps aside while you scroll down, and comes back when you scroll up. */
export default function Nav({ shown, onMenu }) {
  const root = useRef(null), sheet = useRef(null), toggle = useRef(null);
  const [here, setHere] = useState('top');
  const [open, setOpen] = useState(false);
  const running = useStore(bench, (state) => state.running), off = useStore(stage, (state) => state.status === 'off');
  const waiting = useStore(curtain, (state) => state.waiting), covered = useStore(curtain, (state) => state.shown);
  const shop = waiting ? 'wine' : running && !off ? 'night' : 'day';
  const ground = here === 'computer-shop' ? shop : GROUNDS[here] ?? 'day';

  useGSAP(() => {
    // The sections lie outside of this component, so its scope would not find them.
    document.querySelectorAll('main > section[id]').forEach((section) => ScrollTrigger.create({
      trigger: section, start: 'top 40', end: 'bottom 40',
      onToggle: ({ isActive }) => { if (isActive) setHere(section.id); },
    }));
    let last = 0;
    const follow = (self) => {
      const y = self.scroll();
      root.current.dataset.over = y > 8 ? 'yes' : '';
      if (Math.abs(y - last) < 6) return;
      root.current.classList.toggle('is-away', y > last && y > 160 && !root.current.contains(document.activeElement));
      last = y;
    };
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: follow, onRefresh: follow });
  }, { scope: root });

  useEffect(() => {
    if (!open) return undefined;
    const button = toggle.current;
    onMenu(true);
    sheet.current.querySelector('a').focus();
    // Only see-through, not hidden: a hidden link can't take the focus, and Tab has to work from the start.
    if (!reducedMotion()) gsap.fromTo(sheet.current.querySelectorAll('li'), { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.045, ease: 'power3.out' });
    const keys = (event) => {
      if (event.key === 'Escape') setOpen(false);
      if (event.key !== 'Tab') return;
      const stops = [button, ...sheet.current.querySelectorAll('a')];
      const at = stops.indexOf(document.activeElement), next = event.shiftKey ? at - 1 : at + 1;
      event.preventDefault();
      stops[(next + stops.length) % stops.length].focus();
    };
    const wide = window.matchMedia('(min-width: 48rem)');
    const close = () => setOpen(false);
    window.addEventListener('keydown', keys);
    wide.addEventListener('change', close);
    return () => {
      window.removeEventListener('keydown', keys);
      wide.removeEventListener('change', close);
      onMenu(false);
      button.focus({ preventScroll: true });
    };
  }, [open, onMenu]);

  const choose = (event, id) => {
    event.preventDefault();
    setOpen(false);
    // The menu gives the focus back to its button first.
    requestAnimationFrame(() => goTo(id));
  };

  return (
    <header ref={root} className={`nav gutter ${shown ? 'is-shown' : ''} ${open ? 'is-open' : ''}`} data-ground={ground} data-covered={covered || undefined} data-daylight>
      <a href="#top" onClick={open ? (event) => choose(event, 'top') : followLink} className={`nav-home hover-mark ${here === 'top' && !open ? 'is-hidden' : ''}`} tabIndex={here === 'top' ? -1 : undefined}>
        <span className="mark mark-swipe">{person.name}</span>
      </a>
      <nav aria-label="Main" className="max-md:hidden">
        <ul className="flex items-center gap-7">
          {LINKS.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} onClick={followLink} className="nav-link hover-mark" aria-current={BELONGS[here] === id ? 'true' : undefined}>
                <span className="mark mark-swipe">{label}</span>
              </a>
            </li>
          ))}
          <li><a href={person.resume} target="_blank" rel="noreferrer" className="nav-link hover-mark"><span className="mark mark-swipe">Resume</span></a></li>
          <li><a href="#ask" onClick={followLink} className="nav-link hover-mark" aria-keyshortcuts="/"><span className="mark mark-swipe">Ask this page</span> <kbd>/</kbd></a></li>
        </ul>
      </nav>
      <button ref={toggle} type="button" className="nav-toggle md:hidden" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
      <div id="menu" ref={sheet} hidden={!open} className="nav-sheet" data-lenis-prevent>
        <ul>
          {[['work', 'Work'], ['tools', 'Tools'], ['about', 'About'], ['ask', 'Ask this page'], ['contact', 'Contact']].map(([id, label]) => (
            <li key={id}><a href={`#${id}`} onClick={(event) => choose(event, id)} aria-current={(BELONGS[here] ?? here) === id ? 'true' : undefined}><span className="mark">{label}</span></a></li>
          ))}
          <li><a href={person.resume} target="_blank" rel="noreferrer">Resume</a></li>
        </ul>
      </div>
    </header>
  );
}
