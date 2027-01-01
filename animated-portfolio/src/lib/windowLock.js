// Seats held in other windows of this browser. Nothing here is simulated: the browser itself keeps
// the locks (Web Locks API) and lets go of them when a window closes, like the real server does
// when a visitor disconnects.

const PREFIX = 'seat:';

export function createWindowLock(onChange) {
  if (!('locks' in navigator) || typeof BroadcastChannel === 'undefined') return null;
  const channel = new BroadcastChannel('seat-booking');
  let mine = null, letGo = null;

  const read = async () => {
    const { held } = await navigator.locks.query();
    onChange(held.map((lock) => lock.name).filter((name) => name.startsWith(PREFIX) && name !== mine).map((name) => name.slice(PREFIX.length)));
  };
  const tell = () => channel.postMessage('changed');
  // The browser can need a moment to let go of a lock, so look twice.
  channel.addEventListener('message', () => { read(); setTimeout(read, 250); });
  // A window that closes tells the others, so that they don't have to find out on their own.
  window.addEventListener('pagehide', ({ persisted }) => {
    if (persisted) return;
    letGo?.();
    tell();
  });

  return {
    read,
    /** Asks for a seat without waiting. True means it is ours until we give it back or close the window. */
    take(seat) {
      return new Promise((resolve) => {
        navigator.locks.request(PREFIX + seat, { ifAvailable: true }, (lock) => {
          if (!lock) { resolve(false); return undefined; }
          letGo?.();
          mine = PREFIX + seat;
          const held = new Promise((done) => { letGo = done; });
          resolve(true);
          tell();
          return held;
        }).then(tell, () => resolve(false));
      });
    },
    free() {
      letGo?.();
      letGo = mine = null;
    },
  };
}
