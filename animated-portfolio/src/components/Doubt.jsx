import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import { QUESTION_MARK } from '../lib/strokes.js';
import Pen from './Pen.jsx';

/** The pen has no answer, so it draws a question mark. */
export default function Doubt({ className = '' }) {
  const frame = useRef(null), pen = useRef(null);
  useGSAP(() => { pen.current.draw(QUESTION_MARK).add(() => pen.current.putAway(), '+=0.1'); }, { scope: frame });
  return <span ref={frame} className={`doubt ${className}`} aria-hidden="true"><Pen ref={pen} frame={frame} /></span>;
}
