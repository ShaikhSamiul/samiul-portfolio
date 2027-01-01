import { useSyncExternalStore } from 'react';

/** A small piece of state that both React and the 3D stage can read and change. */
export function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    get: () => state,
    set(change) {
      const next = { ...state, ...(typeof change === 'function' ? change(state) : change) };
      if (Object.keys(next).every((key) => Object.is(next[key], state[key]))) return;
      state = next;
      listeners.forEach((listener) => listener(state));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const useStore = (store, select) => useSyncExternalStore(store.subscribe, () => select(store.get()));
