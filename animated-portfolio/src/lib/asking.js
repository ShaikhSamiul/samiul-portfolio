// "Ask this page": finds the sentence that answers a question, scrolls to it and has the pen mark it.
import { facts } from '../data.js';
import { createFinder } from './ask.js';
import { jump } from './scroll.js';
import { createStore } from './store.js';

const find = createFinder(Object.entries(facts).map(([id, fact]) => ({ id, ...fact })));
const PLACES = {
  top: 'the introduction', 'document-analyzer': 'Document Analyzer', 'seat-booking': 'Seat booking', 'computer-shop': 'Computer shop', about: 'About', contact: 'Contact',
};

/** `found` is the fact that answers the question, `missed` a question nothing on the page answers. */
export const asking = createStore({ open: false, question: '', found: null, place: '', missed: null, from: 0, origin: null });

/** Waits until smooth scrolling has come to rest. */
const arrival = (target) => new Promise((resolve) => {
  const start = performance.now();
  let last = null, still = 0;
  const look = () => {
    const { top } = target.getBoundingClientRect();
    still = last !== null && Math.abs(top - last) < 0.5 ? still + 1 : 0;
    last = top;
    if (still > 5 || performance.now() - start > 3500) resolve();
    else requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
});

let pen = null, run = 0, watch = null;
export const lendPen = (next) => { pen = next; };

const wipe = () => {
  watch?.disconnect();
  document.querySelectorAll('.fact.is-found').forEach((fact) => fact.classList.remove('is-found'));
  pen?.clear();
};

export async function ask(question) {
  const text = question.trim();
  if (!text) return;
  const mine = (run += 1);
  wipe();
  const id = find(text)[0]?.fact.id, target = id && document.querySelector(`[data-fact="${id}"]`);
  if (!target) {
    asking.set({ question: text, found: null, missed: text });
    return;
  }
  const place = PLACES[target.closest('section, footer')?.id] ?? 'the end of the page';
  asking.set((state) => ({
    open: true, question: text, found: id, place, missed: null,
    // The way back leads to the place where the first question was asked.
    from: state.open ? state.from : window.scrollY, origin: state.open ? state.origin : document.activeElement,
  }));
  jump(target, { block: 'center' });
  await arrival(target);
  if (mine !== run) return;
  target.classList.add('is-found');
  // Whoever reads on and leaves the answer behind is done with it.
  watch = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && mine === run) closeAsking(false); }, { rootMargin: '90% 0px' });
  watch.observe(target);
  await pen?.mark(target);
  if (mine === run) pen?.putAway();
}

/** Opens the small field from anywhere. */
export const openAsking = () => asking.set((state) => (state.open ? {} : { open: true, from: window.scrollY, origin: document.activeElement }));

export function closeAsking(returnFocus = true) {
  const { origin } = asking.get();
  run += 1;
  wipe();
  asking.set({ open: false, found: null, missed: null, question: '', origin: null });
  if (returnFocus && origin?.isConnected && origin !== document.body) origin.focus({ preventScroll: true });
}

/** Closes the answer and returns to where the question was asked. */
export function goBack() {
  const { from } = asking.get();
  closeAsking();
  jump(from);
}
