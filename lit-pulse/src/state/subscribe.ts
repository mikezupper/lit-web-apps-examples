/**
 * Minimal effect-style subscription on the TC39 signals polyfill.
 *
 * @lit-labs/signals ships watch()/SignalWatcher for template bindings but no
 * standalone effect primitive; canvas drawing is imperative, so this bridges
 * signal changes to a callback. `Signal` here is @lit-labs/signals'
 * re-export of signal-polyfill — same single polyfill copy the directives
 * use, so reactivity is never partitioned.
 */
import { Signal } from '@lit-labs/signals';

export type ReadonlySignal<T> = Signal.State<T> | Signal.Computed<T>;

/**
 * Call `onChange` (at microtask timing) whenever `source` may have changed.
 * Returns an unsubscribe function. Notifications are coalesced per turn;
 * consumers doing paint work should additionally batch via rAF.
 */
export function subscribe<T>(
  source: ReadonlySignal<T>,
  onChange: (value: T) => void,
): () => void {
  let disposed = false;
  const watcher = new Signal.subtle.Watcher(() => {
    // The watcher callback must not read signals synchronously; defer.
    queueMicrotask(() => {
      if (disposed) return;
      watcher.watch(); // re-arm for the next change
      onChange(source.get()); // reading marks the signal clean again
    });
  });
  watcher.watch(source);
  source.get(); // establish a clean starting point so the first change notifies
  return () => {
    disposed = true;
    watcher.unwatch(source);
  };
}
