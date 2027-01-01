import { useEffect, useRef } from 'react';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { facts, project } from '../data.js';
import { clock } from '../lib/holds.js';
import { reducedMotion } from '../lib/scroll.js';
import { useStore } from '../lib/store.js';
import { hall, stage } from '../stage/link.js';
import Fact from './Fact.jsx';

const { liveUrl, githubUrl } = project['seat-booking'];
const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, reducedMotion() ? 0 : ms); });
const WORDS = { mine: 'yours', taken: 'taken' };

/** The same hall as buttons. Hidden while the 3D hall is there, but still usable with the keyboard and screen readers. */
function SeatButtons({ theatre, visible }) {
  const seats = useStore(hall, (state) => state.seats);
  const spot = useStore(hall, (state) => state.spot);
  const group = useRef(null);
  const move = (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 10, ArrowDown: -10 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = theatre.seats.indexOf(event.target.dataset.seat) + step;
    group.current.querySelector(`[data-seat="${theatre.seats[next]}"]`)?.focus();
  };
  return (
    <div ref={group} role="group" aria-label="Seats. Use the arrow keys to move." onKeyDown={move} className={visible ? 'seat-map' : 'seat-map is-hidden'}>
      {theatre.seats.map((name) => (
        <button key={name} type="button" data-seat={name} data-status={seats[name] ?? 'free'} tabIndex={name === (spot ?? 'C4') ? 0 : -1} aria-label={`Seat ${name}, ${WORDS[seats[name]] ?? 'free'}`} aria-pressed={seats[name] === 'mine'} onClick={() => theatre.pick(name)} onFocus={() => hall.set({ spot: name })}>
          {name}
        </button>
      ))}
    </div>
  );
}

function Status({ theatre }) {
  const mine = useStore(hall, (state) => state.mine);
  const left = useStore(hall, (state) => state.left);
  const message = useStore(hall, (state) => state.message);
  const racing = useStore(hall, (state) => state.racing);
  const hovered = useStore(hall, (state) => state.hovered);
  const seats = useStore(hall, (state) => state.seats);
  const looking = hovered && hovered !== mine ? `${hovered} is ${WORDS[seats[hovered]] ?? 'free'}.` : null;
  return (
    <div className="hall-status">
      <p className="title hall-clock" aria-hidden="true">
        {mine ? <><span className="mark" style={{ '--mark': left / 300 }}>{mine}</span> {[...clock(left)].map((sign, i) => <span key={i} className={sign === ':' ? undefined : 'hall-digit'}>{sign}</span>)}</> : 'Choose a seat.'}
      </p>
      <p className="lead min-h-[3em] max-w-[27rem]" role="status">{looking ?? (message || 'It’s yours for five minutes. Nobody else can take it until then.')}</p>
      <p className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" className="button button-dark" disabled={racing} onClick={() => theatre.race(pause)}>Race for a seat</button>
        {mine && <button type="button" className="link" onClick={() => theatre.giveBack()}>Give {mine} back</button>}
      </p>
    </div>
  );
}

/** What was asked, and what Redis answers. */
function Requests() {
  const log = useStore(hall, (state) => state.log);
  return (
    <ol className="hall-log" aria-label="Requests to Redis">
      {log.map(({ id, text, reply }) => (
        <li key={id}>
          <code>{text}</code>
          <code className={reply === 'OK' ? 'is-ok' : ''}>{reply}</code>
        </li>
      ))}
    </ol>
  );
}

export default function SeatBooking({ theatre }) {
  const root = useRef(null), stay = useRef(null);
  const dark = useStore(hall, (state) => state.dark);
  const off = useStore(stage, (state) => state.status === 'off');

  useGSAP(() => {
    // The lights go down when the seat has the screen to itself, and come back when you scroll up again.
    ScrollTrigger.create({ trigger: stay.current, start: 'top 22%', end: 'max', onToggle: ({ isActive }) => hall.set({ dark: isActive }) });
    ScrollTrigger.create({ trigger: stay.current, start: 'top 70%', end: 'bottom 20%', onToggle: ({ isActive }) => (isActive ? theatre.open() : theatre.close()) });
    ScrollTrigger.create({ trigger: '.key-words', start: 'top 72%', end: 'max', toggleClass: 'is-marked' });
  }, { scope: root });

  useEffect(() => () => theatre.close(), [theatre]);

  const second = () => window.open(`${window.location.pathname}#seat-booking`, '_blank', 'popup,width=1000,height=720');

  return (
    <section id="seat-booking" ref={root} data-ground="wine" tabIndex={-1} aria-labelledby="seat-title" className={`hall relative ${dark ? 'is-dark' : ''}`}>
      <div ref={stay} className="hall-stay">
        <div className="hall-ground" data-stage="hall" />
        <div className="hall-words gutter">
          <div className="hall-head">
            <h2 id="seat-title" className="title text-title max-w-[13ch]">Two people want the same seat. Only one can have it.</h2>
          </div>
          <SeatButtons theatre={theatre} visible={off} />
          <div className="hall-foot">
            <Status theatre={theatre} />
            <Requests />
          </div>
        </div>
      </div>
      <div className="hall-facts gutter">
        <div>
          <h3 className="title text-[clamp(1.75rem,3vw,2.75rem)]">The rule is one word: <code className="mark mark-swipe key-words font-mono text-[0.86em] font-bold">NX</code></h3>
          <p className="lead mt-5 max-w-[36rem]">It means “only if nobody has it yet”. Redis answers one request at a time, so even if two arrive together, one is always first and the other gets <code className="font-mono text-[0.92em]">nil</code>. <Fact id="hold">{facts.hold.text}</Fact></p>
          <p className="lead mt-4 max-w-[36rem]"><Fact id="sockets">{facts.sockets.text}</Fact></p>
          <p className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href={liveUrl} target="_blank" rel="noreferrer" className="button button-dark">Open Seat booking</a>
            <a href={githubUrl} target="_blank" rel="noreferrer" className="link">Read its code</a>
          </p>
        </div>
        <div className="self-end">
          <h3 className="text-[1.375rem] leading-tight font-bold">Try to take your own seat</h3>
          <p className="mt-3 max-w-[27rem]">Hold a seat here, then open this page in a second window and click the same seat. Your browser keeps this lock, so you really are refused. Close the window that holds the seat, and it’s free again.</p>
          <p className="mt-4"><button type="button" className="link" onClick={second}>Open a second window</button></p>
          <p className="mt-6 max-w-[27rem] text-white/75">The other visitors in the hall are simulated.</p>
        </div>
      </div>
    </section>
  );
}
