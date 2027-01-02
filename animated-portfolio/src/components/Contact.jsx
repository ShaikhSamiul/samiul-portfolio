import { useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { facts, person } from '../data.js';
import { followLink, goTo } from '../lib/scroll.js';
import { useStore } from '../lib/store.js';
import { closing, stage, wind } from '../stage/link.js';
import Fact from './Fact.jsx';
import Kinetic from './Kinetic.jsx';

const [NAME, HOST] = person.email.split('@');
const ready = () => closing.set({ ready: true }), calm = () => closing.set({ ready: false });
/** The plane lifts a little when you point at something that sends it away. A finger that has tapped there is gone again, so only the keyboard's focus counts. */
const lift = { onPointerEnter: ready, onPointerLeave: calm, onFocus: ({ currentTarget }) => { if (currentTarget.matches(':focus-visible')) ready(); }, onBlur: calm };
const send = () => closing.set((state) => ({ sent: state.sent + 1 }));
/** The plane flies ahead to the top. If it isn't there right now, you go alone. */
const goUp = (id) => {
  if (!closing.get().resting) { goTo(id); return; }
  closing.set({ trip: true });
  goTo(id, { seconds: 2.7, onStop: () => closing.set({ trip: false }) });
};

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
  const landed = useStore(closing, (state) => state.landed), resting = useStore(closing, (state) => state.resting);
  useGSAP(() => {
    ScrollTrigger.create({
      trigger: '.closing-address', start: 'top 92%',
      onEnter: () => { setRaised(true); closing.set({ started: true }); },
    });
  }, { scope: root });

  return (
    <section id="contact" ref={root} tabIndex={-1} aria-labelledby="contact-title" className="closing relative">
      <div className="sunset" aria-hidden="true" />
      <div className="closing-stage" data-stage="closing" />
      <h2 id="contact-title" className="closing-title gutter title text-title">If you have a role for me, or a question about my work, write to me.</h2>
      <div className="closing-rest" data-rest>
        {off && <img src="/stills/plane.webp" alt="" className="still" />}
        <button type="button" data-plane hidden={!landed || off} aria-disabled={!resting} className={`plane-handle hover-mark ${resting ? 'is-resting' : ''}`} onClick={() => closing.set((state) => ({ thrown: state.thrown + 1 }))} {...lift}>
          <span className="mark mark-swipe">Throw the plane</span>
        </button>
      </div>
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
          <p><a href="#top" onClick={(event) => followLink(event, goUp)} className="link">Back to the top</a></p>
        </div>
      </div>
    </section>
  );
}
