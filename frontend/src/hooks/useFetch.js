import { useCallback, useEffect, useRef, useState } from 'react';

// Muat data dari fungsi async; reload() untuk memuat ulang.
export function useFetch(fn, deps = []) {
  const [state, setState] = useState({ loading: true, data: null, meta: null, error: null });
  const seq = useRef(0);
  const load = useCallback(async (silent = false) => {
    seq.current += 1;
    const my = seq.current;
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const r = await fn();
      if (my === seq.current) setState({ loading: false, data: r?.data ?? null, meta: r?.meta ?? null, error: null });
    } catch (e) {
      if (my === seq.current) setState((s) => ({ ...s, loading: false, error: e }));
    }
  }, deps);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
