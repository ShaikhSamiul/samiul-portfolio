import { useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { facts, person } from '../data.js';
import { followLink } from '../lib/scroll.js';
import { useStore } from '../lib/store.js';
import { closing, stage, wind } from '../stage/link.js';
import Fact from './Fact.jsx';
import Kinetic from './Kinetic.jsx';

const [NAME, HOST] = person.email.split('@');
const lift = { onPointerEnter: () => closing.set({ ready: true }), onPointerLeave: () => closing.set({ ready: false }), onFocus: () => closing.set({ ready: true }), onBlur: () => closing.set({ ready: false }) };
const send = () => closing.set((state) => ({ sent: state.sent + 1 }));

function CopyButton() {
  const [state, setState] = useState('ready');
  const timer = useRef(0);
  const copy = async () => {
    let copied = true;
    try { await navigator.clipboard.writeText(person.email); } catch { copied = false; }
    setState(copied ? 'copied' : 'failed');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('ready'), copied ? 4000 : 15000);
  };
  return (
    <>
      <button type="button" className="link" onClick={copy}>{state === 'copied' ? 'Copied' : 'Copy the address'}</button>
      <span role="status" className={state === 'failed' ? 'basis-full font-semibold' : 'sr-only'}>
        {state === 'copied' && 'The address is copied.'}
        {state === 'failed' && <>Your browser didn’t allow copying. The address is <span className="select-all">{person.email}</span>.</>}
      </span>
    </>
  );
}

/** The address fills the full width, and a paper plane made from the document flies over it. */
export default function Contact() {
  const root = useRef(null);
  const [raised, setRaised] = useState(false);
  const off = useStore(stage, (state) => state.status === 'off');
  useGSAP(() => {
    ScrollTrigger.create({
      trigger: '.closing-address', start: 'top 92%', once: true,
      onEnter: () => { setRaised(true); closing.set({ started: true }); },
    });
  }, { scope: root });

  return (
    <section id="contact" ref={root} data-ground="marker" tabIndex={-1} aria-labelledby="contact-title" className="closing relative bg-marker">
      <div className="closing-stage" data-stage="closing" />
      <h2 id="contact-title" className="closing-title gutter title text-title">If you have a role for me, or a question about my work, write to me.</h2>
      <div className="closing-rest" data-rest>{off && <img src="/stills/plane.webp" alt="" className="still" />}</div>
      <p className="closing-address gutter">
        <a href={`mailto:${person.email}`} className="block" onClick={send} {...lift}>
          <Kinetic as="span" label={facts.contact.text} lines={[person.email]} narrow={[NAME, `@${HOST}`]} raised={raised} wind={wind} data-fact="contact" data-runway />
        </a>
      </p>
      <div className="closing-foot gutter">
        <p className="flex flex-wrap content-start items-center gap-x-6 gap-y-3">
          <a href={`mailto:${person.email}`} className="button button-ink" onClick={send} {...lift}>Write an email</a>
          <CopyButton />
        </p>
        <ul className="grid content-start gap-3">
          <li><Fact id="resume">{facts.resume.text}</Fact> <a href={person.resume} target="_blank" rel="noreferrer" className="link">Open my resume</a></li>
          <li><Fact id="code">{facts.code.text}</Fact> <a href={person.github} target="_blank" rel="noreferrer" className="link">See my GitHub</a></li>
          <li>You can also find me on <a href={person.linkedin} target="_blank" rel="noreferrer" className="link">LinkedIn</a>.</li>
        </ul>
        <div className="closing-end">
          <p><Fact id="made">{facts.made.text}</Fact></p>
          <p>© {new Date().getFullYear()} {person.name}</p>
          <p><a href="#top" onClick={followLink} className="link">Back to the top</a></p>
        </div>
      </div>
    </section>
  );
}
