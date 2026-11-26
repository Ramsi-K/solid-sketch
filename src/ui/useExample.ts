import { useEffect, useState } from 'react';
import { loadExample, type ExampleId, type ExampleMasks } from './examples';

/** Loads an example's masks. Keeps the previous masks visible while the next example loads. */
export function useExample(id: ExampleId): { masks: ExampleMasks | null; loadedId: ExampleId | null; loading: boolean; error: string | null } {
  const [state, setState] = useState<{ masks: ExampleMasks | null; loadedId: ExampleId | null; error: string | null }>({
    masks: null,
    loadedId: null,
    error: null,
  });
  useEffect(() => {
    let cancelled = false;
    loadExample(id).then(
      (masks) => {
        if (!cancelled) setState({ masks, loadedId: id, error: null });
      },
      (e: unknown) => {
        if (!cancelled) setState((s) => ({ ...s, error: e instanceof Error ? e.message : String(e) }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [id]);
  return { ...state, loading: state.loadedId !== id && state.error === null };
}
