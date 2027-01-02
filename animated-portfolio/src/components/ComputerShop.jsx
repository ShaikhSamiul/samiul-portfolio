import { useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { facts, parts, project } from '../data.js';
import { checkBuild } from '../lib/fit.js';
import { reducedMotion } from '../lib/scroll.js';
import { useStore } from '../lib/store.js';
import { bench, curtain, stage } from '../stage/link.js';
import Fact from './Fact.jsx';

const { liveUrl, githubUrl } = project['computer-shop'];

/** Checks the parts that are already in the cabinet. */
const check = ({ placed, choice }) => checkBuild(Object.fromEntries(parts.slice(0, placed).map((part) => [part.id, part.options[choice[part.id]]])));
const change = (update) => bench.set((state) => {
  const next = { ...state, ...update(state) };
  const problems = check(next);
  return { ...next, problems, running: next.running && next.placed === parts.length && !Object.keys(problems).length };
});

function Part({ part, index }) {
  const placed = useStore(bench, (state) => index < state.placed);
  const chosen = useStore(bench, (state) => state.choice[part.id]);
  const problem = useStore(bench, (state) => state.problems[part.id]);
  const choose = (option) => change((state) => ({ choice: { ...state.choice, [part.id]: option }, placed: Math.max(state.placed, index + 1) }));
  return (
    <li className="part" data-part={part.id}>
      <h3 className="title part-name"><span className="mark mark-swipe" style={{ '--mark': placed && !problem ? 1 : 0 }}>{part.name}</span></h3>
      <p className="mt-2 max-w-[24rem]">{part.rule}</p>
      {part.options.length > 1 ? (
        <fieldset className="part-options">
          <legend className="sr-only">Choose a {part.name.toLowerCase()}</legend>
          {part.options.map(({ label }, i) => (
            <label key={label} className="part-option">
              <input type="radio" name={part.id} checked={chosen === i} onChange={() => choose(i)} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="mt-3 font-semibold">{part.options[0].label}{part.options[0].note && `, ${part.options[0].note}`}</p>
      )}
      <p className="part-problem" role="status">{problem}</p>
    </li>
  );
}

function Switch() {
  const placed = useStore(bench, (state) => state.placed);
  const wrong = useStore(bench, (state) => Object.keys(state.problems).length);
  const running = useStore(bench, (state) => state.running);
  const ready = placed === parts.length && !wrong;
  return (
    <div className="part part-end">
      <p className="title part-name">{running ? 'It runs.' : wrong ? 'Something doesn’t fit.' : 'Everything fits.'}</p>
      <p className="mt-2 max-w-[24rem]">{wrong ? 'Go back to the part marked in red and choose the other one.' : 'Go back up and choose another processor or graphics card to see what happens.'}</p>
      <p className="mt-5">
        <button type="button" className="button" disabled={!ready} aria-pressed={running} onClick={() => bench.set({ running: !running })}>{running ? 'Switch it off' : 'Switch it on'}</button>
      </p>
    </div>
  );
}

export default function ComputerShop() {
  const root = useRef(null);
  const off = useStore(stage, (state) => state.status === 'off');
  const running = useStore(bench, (state) => state.running);
  const [calm] = useState(reducedMotion);
  // While the curtain opens, the title and the computer stand still behind it. Without a curtain, there is nothing to wait for.
  const hangs = useStore(curtain, (state) => state.hangs) && !calm, waiting = useStore(curtain, (state) => state.waiting);

  useGSAP(() => {
    // Scrolling only says which part is next. Each part then plays its whole move, forwards or back.
    gsap.utils.toArray('[data-part]').forEach((row, i) => {
      ScrollTrigger.create({
        // The empty cabinet stands there from the start.
        trigger: i ? row : root.current, start: i ? 'top 68%' : 'top 60%', end: 'max',
        onToggle: ({ isActive }) => change((state) => ({ placed: isActive ? Math.max(state.placed, i + 1) : Math.min(state.placed, i) })),
      });
    });
    ScrollTrigger.create({ trigger: '.key-words', start: 'top 72%', end: 'max', toggleClass: 'is-marked' });
  }, { scope: root });

  return (
    <section id="computer-shop" ref={root} tabIndex={-1} aria-labelledby="shop-title" className={`shop-room relative ${hangs ? 'has-curtain' : ''} ${waiting ? 'is-waiting' : ''} ${running && !off ? 'is-night' : ''}`}>
      <div className="shop">
        <div className="shop-head gutter" data-stage="curtain">
          <div className="shop-intro" data-stands>
            <h2 id="shop-title" className="title text-title">Eight parts, and all of them have to fit.</h2>
            <p className="lead mt-6 max-w-[34rem]"><Fact id="shop">{facts.shop.text}</Fact> Scroll to build one, then try a part that doesn’t belong.</p>
          </div>
          {hangs && <div className="shop-stand" data-stand />}
        </div>
        <div className="shop-stage" data-daylight><div data-stage="bench" className={`h-full ${off ? 'shop-still' : ''}`}>{off && <img src="/stills/computer.webp" alt="" />}</div></div>
        <div className="shop-words gutter">
          <ol data-parts>{parts.map((part, i) => <Part key={part.id} part={part} index={i} />)}</ol>
          <Switch />
        </div>
      </div>
      <div className="shop-facts gutter">
        <p className="title max-w-[20ch] text-[clamp(1.75rem,3vw,2.75rem)]!"><Fact id="team">{facts.team.text}</Fact> Now I’m rebuilding the shop so that it <span className="mark mark-swipe key-words">checks the parts for you.</span></p>
        <div className="grid content-start gap-5">
          <p className="lead"><Fact id="rebuild">{facts.rebuild.text}</Fact> It has React and TypeScript in front, Express and MongoDB behind, and a separate panel where staff manage products, orders and repairs.</p>
          <p className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href={liveUrl} target="_blank" rel="noreferrer" className="button">Open the first version</a>
            <a href={githubUrl} target="_blank" rel="noreferrer" className="link">Read its code</a>
          </p>
        </div>
      </div>
    </section>
  );
}
