import { useEffect, useState } from 'react';
import { loadExample, type ExampleId, type ExampleMasks } from './examples';

export interface ExampleState {
  /** Masks of the example on screen. Kept while the next one loads, and if it fails. */
  readonly masks: ExampleMasks | null;
  /** The example whose masks are on screen. */
  readonly loadedId: ExampleId | null;
  /** True while the requested example is loading. */
  readonly loading: boolean;
  /** Set when the requested example failed to load. Cleared when another example is requested. */
  readonly error: string | null;
}

/** `attempt` changes when the user asks to try the same example again. */
export function useExample(id: ExampleId, attempt = 0): ExampleState {
  const [state, setState] = useState<{ masks: ExampleMasks | null; loadedId: ExampleId | null; error: { id: ExampleId; message: string } | null }>({
    masks: null,
    loadedId: null,
    error: null,
  });
  useEffect(() => {
    let cancelled = false;
    setState((s) => (s.error ? { ...s, error: null } : s));
    loadExample(id).then(
      (masks) => {
        if (!cancelled) setState({ masks, loadedId: id, error: null });
      },
      (e: unknown) => {
        // The page shows a plain message; the technical detail goes to the console.
        console.error(`Could not load the example "${id}".`, e);
        if (!cancelled) setState((s) => ({ ...s, error: { id, message: e instanceof Error ? e.message : String(e) } }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [id, attempt]);
  const error = state.error && state.error.id === id ? state.error.message : null;
  return { masks: state.masks, loadedId: state.loadedId, loading: state.loadedId !== id && error === null, error };
}
