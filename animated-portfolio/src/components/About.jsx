import { useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { education, facts, university } from '../data.js';
import { lightAt, turnPenShadow } from '../lib/day.js';
import { reducedMotion } from '../lib/scroll.js';
import { day } from '../stage/link.js';
import Fact from './Fact.jsx';

const FIRST = 2022, LAST = 2028, YEARS = LAST - FIRST;
const across = (year) => ((year - FIRST) / YEARS) * 100;
const thisMoment = () => {
  const now = new Date(), start = new Date(now.getFullYear(), 0, 1), end = new Date(now.getFullYear() + 1, 0, 1);
  return now.getFullYear() + (now - start) / (end - start);
};

/** Education, drawn along a ruler that measures years. The pen stops at today. */
export default function About() {
  const root = useRef(null), pen = useRef(null);
  const [today] = useState(thisMoment);
  const now = Math.min(Math.max(today, FIRST), LAST);

  useGSAP(() => {
    const quiet = reducedMotion(), strokes = gsap.utils.toArray('.study-done');
    if (quiet) { gsap.set(strokes, { scaleX: 1 }); return; }
    const line = pen.current.offsetParent, timeline = gsap.timeline({
      scrollTrigger: { trigger: '.timeline', start: 'top 80%' },
      onStart: () => { pen.current.querySelector('.pen-sun').style.transform = turnPenShadow(lightAt(day.get().hour)); },
    });
    // The ruler is pushed in first, then the pen draws along it. The labels are there from the start.
    timeline.from('.ruler', { xPercent: 104, duration: 0.95, ease: 'power3.out' }).from('.study', { autoAlpha: 0, duration: 0.3 }, '-=0.3');
    const body = '.study-pen .pen-body', shade = '.study-pen .pen-shade';
    gsap.set(body, { x: 10, y: -24 });
    gsap.set(shade, { x: 32, y: 24, opacity: 0.4 });
    education.forEach(({ from, to }, i) => {
      const end = Math.min(to, now), x = (year) => (across(year) / 100) * line.clientWidth;
      if (end <= from) return;
      timeline
        .to(pen.current, { x: () => x(from), autoAlpha: 1, duration: i ? 0.3 : 0.5, ease: 'power2.inOut' })
        .to([body, shade], { x: 0, y: 0, opacity: 1, duration: 0.18 }, '-=0.18')
        .to(pen.current, { x: () => x(end), duration: (end - from) * 0.42, ease: 'power1.inOut' })
        .to(strokes[i], { scaleX: 1, duration: (end - from) * 0.42, ease: 'power1.inOut' }, '<')
        .to(body, { x: 6, y: -12, duration: 0.12 })
        .to(shade, { x: 14, y: 11, opacity: 0.7, duration: 0.12 }, '<');
    });
    timeline.from('.today', { autoAlpha: 0, y: 12, duration: 0.4 }).to(pen.current, { x: '+=140', autoAlpha: 0, duration: 0.5, ease: 'power2.in' }, '<');
  }, { scope: root });

  return (
    <section id="about" ref={root} tabIndex={-1} aria-labelledby="about-title" className="relative overflow-x-clip py-[clamp(5rem,11vw,9rem)]">
      <span className="window-light" style={{ top: '-6%' }} aria-hidden="true" />
      <div className="gutter about-words relative z-30">
        <h2 id="about-title" className="title text-title"><Fact id="strengths">{facts.strengths.text}</Fact></h2>
        <p className="lead max-w-[30rem]"><Fact id="ai">{facts.ai.text}</Fact> I study at {university}.</p>
      </div>
      <div className="timeline gutter">
        <div className="study-line" aria-hidden="true">
          {education.map(({ id, from, to }) => (
            <span key={id} className="study" style={{ left: `${across(from)}%`, width: `${across(to) - across(from)}%` }}>
              <span className="study-done" style={{ width: `${(Math.max(0, Math.min(now, to) - from) / (to - from)) * 100}%` }} />
            </span>
          ))}
          <span className="today" style={{ left: `${across(now)}%` }}>Today</span>
          <span ref={pen} className="pen study-pen">
            <span className="pen-sun"><img src="/stills/pen-shadow.webp" alt="" className="pen-shade" /></span>
            <img src="/stills/pen.webp" alt="" className="pen-body" />
          </span>
        </div>
        <div className="ruler" data-height="0.9" aria-hidden="true">
          {Array.from({ length: YEARS * 12 + 1 }, (_, i) => <i key={i} data-size={i % 12 === 0 ? 'year' : i % 6 === 0 ? 'half' : undefined} style={{ left: `${(i / (YEARS * 12)) * 100}%` }} />)}
          {Array.from({ length: YEARS + 1 }, (_, i) => <b key={i} style={{ left: `${(i / YEARS) * 100}%` }}>{FIRST + i}</b>)}
        </div>
        <ol className="studies">
          {education.map(({ id, from, to }) => (
            <li key={id} style={{ '--from': `${across(from)}%`, '--room': `${across(to) - across(from)}%` }}>
              <Fact id={id}>{facts[id].text}</Fact>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
