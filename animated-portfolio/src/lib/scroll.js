export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let lenis = null;
/** The app hands over its Lenis instance, so that jumps can end a scroll that is still under way. */
export const lendLenis = (next) => { lenis = next; };

/**
 * Every jump on this page goes through here. `target` is an element or a position.
 * After a turn of the wheel, Lenis keeps the page moving for a second and would cancel the jump.
 */
export function jump(target, { smooth = true, block = 'start' } = {}) {
  const behavior = smooth && !reducedMotion() ? 'smooth' : 'auto';
  lenis?.reset();
  if (typeof target === 'number') window.scrollTo({ top: target, behavior });
  else target.scrollIntoView({ behavior, block });
}

/** Scrolls to a section, puts it in the address bar and moves the keyboard focus there. */
export function goTo(id, { remember = true, smooth = true } = {}) {
  const target = document.getElementById(id);
  if (!target) return;
  if (remember && window.location.hash !== `#${id}`) {
    // The browser's Back button returns to the place you are leaving now.
    window.history.replaceState({ y: window.scrollY }, '');
    window.history.pushState(null, '', `#${id}`);
  }
  jump(target, { smooth });
  target.focus({ preventScroll: true });
}

/** Follows the browser's Back and Forward buttons. Returns a function that stops it. */
export function followHistory() {
  const move = ({ state }) => jump(state?.y ?? document.getElementById(decodeURIComponent(window.location.hash.slice(1))) ?? 0);
  window.addEventListener('popstate', move);
  return () => window.removeEventListener('popstate', move);
}

/** For links to a place on this page. Lets new-tab clicks through. */
export function followLink(event) {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const id = event.currentTarget.hash.slice(1);
  if (!document.getElementById(id)) return;
  event.preventDefault();
  goTo(id);
}
