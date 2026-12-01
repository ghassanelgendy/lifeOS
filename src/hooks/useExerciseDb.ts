import { useEffect, useState } from 'react';
import { loadExerciseDb } from '../data/exerciseDb';
import type { CatalogExercise } from '../data/exerciseCatalog';

/** The bundled exercise database, loaded on first use. Not a query: it is never persisted twice. */
export function useExerciseDb() {
  const [state, setState] = useState<{ data: CatalogExercise[]; error: boolean }>({ data: [], error: false });
  useEffect(() => {
    let cancelled = false;
    loadExerciseDb().then(
      (data) => !cancelled && setState({ data, error: false }),
      () => !cancelled && setState({ data: [], error: true })
    );
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}
