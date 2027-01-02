import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { facts, person, suggestions } from '../data.js';
import { ask, asking, closeAsking, goBack, lendPen, openAsking } from '../lib/asking.js';
import { reducedMotion } from '../lib/scroll.js';
import { useStore } from '../lib/store.js';
import Doubt from './Doubt.jsx';
import Pen from './Pen.jsx';

const mail = (question) => `mailto:${person.email}?subject=${encodeURIComponent('A question about your work')}&body=${encodeURIComponent(question)}`;

/** Sentences come and go in the field until somebody clicks or types. */
function useExamples(field, active) {
  useEffect(() => {
    if (!active || reducedMotion()) return undefined;
    const input = field.current;
    let example = 0, letter = 0, wait = 0, timer = 0;
    const seen = new IntersectionObserver(([entry]) => { input.dataset.seen = entry.isIntersecting ? 'yes' : ''; });
    seen.observe(input);
    timer = setInterval(() => {
      if (!input.dataset.seen || document.hidden || document.activeElement === input || input.value) return;
      const text = suggestions[example];
      input.dataset.example = text;
      if (letter <= text.length) { input.placeholder = text.slice(0, letter); letter += 1; return; }
      wait += 1;
      if (wait > 34) { wait = letter = 0; example = (example + 1) % suggestions.length; }
    }, 55);
    return () => { clearInterval(timer); seen.disconnect(); };
  }, [field, active]);
}

function Missed() {
  const missed = useStore(asking, (state) => state.missed);
  return missed && <>Nothing on this page answers that. You can <a href={mail(missed)} className="underline underline-offset-4">ask me by email</a>.</>;
}

/** The section with the large field. */
export function AskSection() {
  const root = useRef(null), field = useRef(null);
  const [question, setQuestion] = useState('');
  const open = useStore(asking, (state) => state.open), missed = useStore(asking, (state) => state.missed);
  useExamples(field, true);

  useGSAP(() => {
    if (reducedMotion()) return;
    gsap.from('.ask-field', { clipPath: 'inset(0 100% 0 0)', duration: 0.9, ease: 'power3.inOut', scrollTrigger: { trigger: '.ask-field', start: 'top 82%' }, clearProps: 'clipPath' });
  }, { scope: root });

  return (
    <section id="ask" ref={root} tabIndex={-1} aria-labelledby="ask-title" className="gutter relative py-[clamp(5rem,11vw,9rem)]">
      <span className="window-light" style={{ top: '4%' }} aria-hidden="true" />
      <div className="relative z-30">
        <h2 id="ask-title" className="title text-title">Ask this page a question.</h2>
        <p className="lead mt-6 max-w-[38rem]">It finds the sentence that answers you, takes you there and marks it. It compares words, so there’s no AI in this one.</p>
        <form className="ask-field" onSubmit={(event) => { event.preventDefault(); ask(question || field.current.dataset.example || suggestions[0]); }}>
          <label htmlFor="question" className="sr-only">Your question</label>
          <input ref={field} id="question" type="text" autoComplete="off" enterKeyHint="search" maxLength={140} placeholder={suggestions[0]} value={question} onChange={(event) => setQuestion(event.target.value)} />
          <button type="submit" className="button">Find the answer</button>
        </form>
        <div className="relative">
          {missed && !open && <Doubt key={missed} className="ask-doubt" />}
          <p className="mt-4 min-h-[1.6em] max-w-[70%] font-semibold" role="status">{!open && <Missed />}</p>
          <ul className="mt-4 flex flex-wrap gap-x-8" aria-label="Examples">
            {suggestions.map((text) => <li key={text}><button type="button" className="question hover-mark" onClick={() => { setQuestion(text); ask(text); }}><span className="mark mark-swipe">{text}</span></button></li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** A small bar that you can open anywhere with the / key. It also holds the way back. */
export function AskBar({ frame }) {
  const pen = useRef(null), field = useRef(null);
  const open = useStore(asking, (state) => state.open);
  const found = useStore(asking, (state) => state.found);
  const place = useStore(asking, (state) => state.place);
  const missed = useStore(asking, (state) => state.missed);
  const [question, setQuestion] = useState('');

  useEffect(() => { lendPen(pen.current); return () => lendPen(null); }, []);
  useEffect(() => {
    const keys = (event) => {
      if (event.key === 'Escape' && asking.get().open) { closeAsking(); return; }
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable) return;
      event.preventDefault();
      // The field is ready before this event is over. Whoever types on right away doesn't lose a letter.
      flushSync(openAsking);
      field.current?.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, []);
  useEffect(() => {
    // Lines move when the window changes, and the strokes have to follow.
    const watch = new ResizeObserver(() => pen.current?.refresh());
    watch.observe(frame.current);
    return () => watch.disconnect();
  }, [frame]);

  const again = () => {
    flushSync(() => { asking.set({ found: null }); setQuestion(''); });
    field.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <div className="page-pen"><Pen ref={pen} frame={frame} /></div>
      <div className={`ask-bar ${open ? 'is-open' : ''}`} role="search" aria-label="Ask this page" inert={!open}>
        {found ? (
          <div className="ask-found">
            <p role="status"><span className="sr-only">{facts[found].text}</span>Found in {place}.</p>
            <button type="button" onClick={goBack}>Back</button>
            <button type="button" onClick={again}>Ask again</button>
          </div>
        ) : (
          <form onSubmit={(event) => { event.preventDefault(); ask(question); }}>
            <label htmlFor="quick-question" className="sr-only">Ask this page a question</label>
            <input ref={field} id="quick-question" type="text" autoComplete="off" enterKeyHint="search" maxLength={140} placeholder="Ask this page a question" value={question} onChange={(event) => setQuestion(event.target.value)} />
            <button type="submit">Find</button>
          </form>
        )}
        <button type="button" className="ask-close" onClick={() => closeAsking()} aria-label="Close">
          <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
        </button>
        {!found && (
          <div className="ask-missed">
            {missed && open && <Doubt key={missed} />}
            <p role="status"><Missed /></p>
          </div>
        )}
      </div>
    </>
  );
}
