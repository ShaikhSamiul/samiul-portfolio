export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let lenis = null, stopGliding = null;
/** The app hands over its Lenis instance, so that jumps can end a scroll that is still under way. */
export const lendLenis = (next) => { lenis = next; };

/**
 * Every jump on this page goes through here. `target` is an element or a position.
 * After a turn of the wheel, Lenis keeps the page moving for a second and would cancel the jump.
 */
export function jump(target, { smooth = true, block = 'start' } = {}) {
  const behavior = smooth && !reducedMotion() ? 'smooth' : 'auto';
  stopGliding?.();
  lenis?.reset();
  // Some things stand still while you scroll on. You see them best from where a link to their section leads.
  const still = target.closest?.('[data-stands]');
  if (typeof target === 'number') window.scrollTo({ top: target, behavior });
  else if (still) still.closest('section').scrollIntoView({ behavior, block: 'start' });
  else target.scrollIntoView({ behavior, block });
}

/** Scrolls for a given time. Whoever turns the wheel, touches the page or presses a key takes over, and `onStop` is called. */
function glide(target, { seconds, onStop }) {
  const names = ['wheel', 'touchstart', 'keydown'];
  const done = () => { names.forEach((name) => window.removeEventListener(name, interrupt)); stopGliding = null; };
  const stop = () => { done(); onStop?.(); };
  const interrupt = ({ type, key, repeat }) => {
    if (repeat || ['Shift', 'Control', 'Alt', 'Meta'].includes(key)) return;
    // Lenis follows the wheel from wherever it is. For everything else it has to be told.
    if (type !== 'wheel') lenis.reset();
    stop();
  };
  lenis.reset();
  stopGliding?.();
  stopGliding = stop;
  names.forEach((name) => window.addEventListener(name, interrupt, { passive: true }));
  lenis.scrollTo(target, { duration: seconds, easing: (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2), onComplete: done });
}

/** Scrolls to a section, puts it in the address bar and moves the keyboard focus there. With `seconds`, the way there takes that long. */
export function goTo(id, { remember = true, smooth = true, seconds = 0, onStop } = {}) {
  const target = document.getElementById(id);
  if (!target) return;
  if (remember && window.location.hash !== `#${id}`) {
    // The browser's Back button returns to the place you are leaving now.
    window.history.replaceState({ y: window.scrollY }, '');
    window.history.pushState(null, '', `#${id}`);
  }
  if (seconds && lenis && !reducedMotion()) glide(target, { seconds, onStop });
  else jump(target, { smooth });
  target.focus({ preventScroll: true });
}

/** Follows the browser's Back and Forward buttons. Returns a function that stops it. */
export function followHistory() {
  const move = ({ state }) => jump(state?.y ?? document.getElementById(decodeURIComponent(window.location.hash.slice(1))) ?? 0);
  window.addEventListener('popstate', move);
  return () => window.removeEventListener('popstate', move);
}

/** For links to a place on this page. Lets new-tab clicks through. `go` can take another way there. */
export function followLink(event, go = goTo) {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const id = event.currentTarget.hash.slice(1);
  if (!document.getElementById(id)) return;
  event.preventDefault();
  go(id);
}
