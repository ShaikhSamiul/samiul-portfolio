import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { facts, person, projects } from '../data.js';
import { followLink, goTo, reducedMotion } from '../lib/scroll.js';
import { useStore } from '../lib/store.js';
import { opening, stage } from '../stage/link.js';
import Fact from './Fact.jsx';
import Kinetic from './Kinetic.jsx';

export default function Opening({ children }) {
  const root = useRef(null);
  const raised = useStore(opening, (state) => state.raised);
  const hovered = useStore(opening, (state) => state.hovered);
  const status = useStore(stage, (state) => state.status);

  // Who I am can be read right away. The buttons follow when the page can scroll. Until then they are only see-through, so the Tab key finds them already.
  useGSAP(() => {
    if (reducedMotion()) return;
    gsap.from('.lead', { autoAlpha: 0, y: 18, duration: 0.7, ease: 'power3.out' });
    gsap.set('.arrive', { opacity: 0, y: 18 });
  }, { scope: root });
  useGSAP(() => {
    if (raised && !reducedMotion()) gsap.to('.arrive', { opacity: 1, y: 0, duration: 0.7, delay: 0.6, ease: 'power3.out' });
  }, { scope: root, dependencies: [raised] });

  const open = () => {
    const object = opening.get().hovered;
    if (object) goTo(projects.find((item) => item.object === object).id);
  };

  return (
    <section id="top" ref={root} tabIndex={-1} aria-label="Introduction" onClick={open} className={`opening relative ${hovered ? 'cursor-pointer' : ''} ${status === 'off' ? 'is-still' : ''}`}>
      <div className="opening-name gutter">
        <Kinetic as="h1" label={person.name} lines={[person.name]} narrow={person.name.split(' ')} raised={raised} folds className="relative z-10" />
        {children}
      </div>
      <div className="opening-stage" data-stage="opening">
        <div className="opening-frame">
          {status === 'off' && (
            <picture>
              <source media="(max-width: 47.99rem)" srcSet="/stills/opening-tall.webp" />
              <img src="/stills/opening.webp" alt="" className="opening-still" />
            </picture>
          )}
          {projects.map((item) => (
            <a key={item.id} href={`#${item.id}`} data-label={item.object} onClick={followLink} className={`object-label hover-mark ${hovered === item.object ? 'is-hovered' : ''}`}>
              <span className="mark mark-swipe">{item.name}</span>
            </a>
          ))}
        </div>
      </div>
      <div className="opening-words gutter">
        <p className="lead max-w-[25rem] font-medium">
          <Fact id="who">{facts.who.text}</Fact> <Fact id="role">{facts.role.text}</Fact>
        </p>
        <p className="arrive mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <a href="#work" onClick={followLink} className="button">See my work</a>
          <a href={person.resume} target="_blank" rel="noreferrer" className="link">Open my resume</a>
        </p>
      </div>
    </section>
  );
}
