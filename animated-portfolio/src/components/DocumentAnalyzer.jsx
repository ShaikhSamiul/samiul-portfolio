import { useCallback, useEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { facts, handbook, project, savedAnswers } from '../data.js';
import { jump, reducedMotion } from '../lib/scroll.js';
import { useStore } from '../lib/store.js';
import { flight } from '../stage/link.js';
import Fact from './Fact.jsx';
import Pen from './Pen.jsx';

const { liveUrl, githubUrl } = project['document-analyzer'];

/** "Yes, they are [1l, 1m]. However…" → words and tags, in reading order. */
const pieces = savedAnswers.map(({ answer }) => answer.split(/(\[[^\]]+\])/).flatMap((part) => (part.startsWith('[')
  ? part.slice(1, -1).split(', ').map((tag) => ({ tag }))
  : part.split(/(?<=\s)/).filter(Boolean).map((word) => ({ word })))));

/** In windows this wide, the page stands next to the questions and not below them. */
const BESIDE = '(min-width: 64rem)';
const isBeside = () => window.matchMedia(BESIDE).matches;

function Page({ ref, landed }) {
  return (
    <article ref={ref} data-sheet data-height="2.75" className={`sheet ${landed ? '' : 'is-flying'}`} aria-label="Four sections from the Quillfern staff handbook">
      {handbook.map(({ title, sentences, table }) => (
        <section key={title}>
          <h3>{title}</h3>
          <p>{sentences.map(({ tag, text }) => <span key={text}><span data-tag={tag}>{text}</span> </span>)}</p>
          {table && (
            <table>
              <thead><tr>{table.head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr></thead>
              <tbody>{table.rows.map(({ tag, cells }) => <tr key={cells[0]} data-tag={tag}>{cells.map((cell) => <td key={cell}><span>{cell}</span></td>)}</tr>)}</tbody>
            </table>
          )}
        </section>
      ))}
    </article>
  );
}

export default function DocumentAnalyzer() {
  const root = useRef(null), sheet = useRef(null), frame = useRef(null), pen = useRef(null), answer = useRef(null);
  const [asked, setAsked] = useState(-1);
  const landed = useStore(flight, (state) => state.landed || !state.active);

  const { contextSafe } = useGSAP(() => {
    // The first question asks itself once the page has arrived, as an example.
    // If you can't see the whole page next to the answer, the example is about its first section.
    gsap.matchMedia().add({ beside: BESIDE, below: '(max-width: 63.99rem)' }, ({ conditions: { beside } }) => {
      const whole = () => beside && sheet.current.offsetHeight < window.innerHeight;
      ScrollTrigger.create({
        trigger: frame.current, start: beside ? 'top 55%' : 'top 82%', once: true,
        onEnter: () => setAsked((current) => (current < 0 ? (whole() ? 0 : 3) : current)),
      });
    });
  }, { scope: root });

  // eslint-disable-next-line react-hooks/refs
  const play = contextSafe((index) => {
    pen.current.clear();
    const parts = [...answer.current.querySelectorAll('[data-piece]')], quiet = reducedMotion();
    const timeline = gsap.timeline(), linesFor = (tag) => {
      const target = sheet.current.querySelector(`[data-tag="${tag}"]`);
      return target.tagName === 'TR' ? [...target.querySelectorAll('span')] : target;
    };
    if (quiet) {
      gsap.set(parts, { autoAlpha: 1 });
      for (const { tag } of pieces[index]) if (tag) pen.current.mark(linesFor(tag), { id: tag });
      return timeline;
    }
    gsap.set(parts, { autoAlpha: 0 });
    let words = [];
    const flush = () => {
      if (words.length) timeline.to(words, { autoAlpha: 1, duration: 0.1, stagger: 0.028, ease: 'none' });
      words = [];
    };
    pieces[index].forEach(({ tag }, i) => {
      if (!tag) { words.push(parts[i]); return; }
      flush();
      timeline.add(() => {
        // The words wait until the pen is done.
        timeline.pause();
        timeline.stroke = pen.current.mark(linesFor(tag), { id: tag });
        timeline.stroke.eventCallback('onComplete', () => timeline.resume());
      });
      timeline.to(parts[i], { autoAlpha: 1, duration: 0.12 });
    });
    flush();
    timeline.add(() => pen.current.putAway(), '+=0.15');
    return timeline;
  });

  useEffect(() => {
    if (asked < 0 || !landed) return undefined;
    const marker = pen.current, timeline = play(asked);
    return () => {
      timeline.stroke?.kill();
      timeline.kill();
      // When the page takes off again, nothing stays behind in the air.
      if (!flight.get().landed) { marker.clear(); marker.putAway(); }
    };
  }, [asked, landed, play]);

  useEffect(() => {
    const watch = new ResizeObserver(() => pen.current?.refresh());
    watch.observe(sheet.current);
    return () => watch.disconnect();
  }, []);

  const show = useCallback((tag) => pen.current.focus(tag), []);
  /** Brings a sentence into view if it is somewhere else on the screen. */
  const find = (tag) => {
    const target = sheet.current.querySelector(`[data-tag="${tag}"]`), { top, bottom } = target.getBoundingClientRect();
    if (top < 80 || bottom > window.innerHeight - 40) jump(target, { block: 'center' });
  };
  /** Asks a question. On a low screen the sentences can be out of sight, so the view moves just far enough to show them. */
  const ask = (index) => {
    setAsked(index);
    const last = pieces[index].findLast(({ tag }) => tag).tag;
    if (isBeside()) jump(sheet.current.querySelector(`[data-tag="${last}"]`), { block: 'nearest' });
  };
  const current = asked < 0 ? null : savedAnswers[asked];

  return (
    <section id="document-analyzer" ref={root} tabIndex={-1} aria-labelledby="analyzer-title" className="relative">
      <div className="gutter analyzer">
        <div className="analyzer-words">
          <h2 id="analyzer-title" className="title text-title">Ask a PDF a question. See the exact sentences behind the answer.</h2>
          <p className="lead mt-6 max-w-[34rem]"><Fact id="analyzer">{facts.analyzer.text}</Fact> The marker shows where each answer comes from.</p>
          <div className="mt-9">
            <h3 id="questions" className="font-bold">Choose a question</h3>
            <ul className="mt-2" aria-labelledby="questions">
              {savedAnswers.map(({ question }, i) => (
                <li key={question}>
                  <button type="button" className="question hover-mark" aria-pressed={asked === i} onClick={() => ask(i)}>
                    <span className="mark mark-swipe" style={asked === i ? { '--mark': 1 } : undefined}>{question}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="answer" aria-live="polite">
            {pieces.map((answer, i) => (
              <p key={savedAnswers[i].question} className="answer-size" aria-hidden="true">
                {answer.map(({ word, tag }, k) => (tag ? <span key={k} className="cite">{tag}</span> : word))}
              </p>
            ))}
            {current && (
              <p ref={answer} key={asked}>
                {pieces[asked].map(({ word, tag }, i) => (tag
                  ? <button key={i} type="button" data-piece className="cite" aria-label={`Show sentence ${tag}`} onClick={() => find(tag)} onPointerEnter={() => show(tag)} onPointerLeave={() => show(null)} onFocus={() => show(tag)} onBlur={() => show(null)}>{tag}</button>
                  : <span key={i} data-piece>{word}</span>))}
              </p>
            )}
          </div>
        </div>
        <div ref={frame} className="analyzer-page">
          <Pen ref={pen} frame={frame} />
          <Page ref={sheet} landed={landed} />
          <p className="analyzer-note">These are the app’s own saved answers about its sample PDF, a handbook for a made-up company.</p>
        </div>
      </div>
      <div className="gutter analyzer-facts">
        <p className="title text-[clamp(1.75rem,3vw,2.75rem)]!"><Fact id="tags">{facts.tags.text}</Fact> Then the browser finds those sentences and marks them.</p>
        <div className="grid content-start gap-5">
          <p className="lead">Python, FastAPI and LangChain run on the server. Gemini writes the answers and Pinecone finds the right passages. React and PDF.js draw the page you read.</p>
          <p className="lead"><Fact id="privacy">{facts.privacy.text}</Fact> <Fact id="tests">{facts.tests.text}</Fact></p>
          <p className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href={liveUrl} target="_blank" rel="noreferrer" className="button">Open Document Analyzer</a>
            <a href={githubUrl} target="_blank" rel="noreferrer" className="link">Read its code</a>
          </p>
        </div>
      </div>
    </section>
  );
}
