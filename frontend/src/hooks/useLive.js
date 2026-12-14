import { useEffect, useRef, useState } from 'react';

// Real-time via SSE /api/public/stream; fallback polling 5 detik bila SSE terputus (FR-34)
export function useLive(onChange) {
  const cb = useRef(onChange);
  cb.current = onChange;
  const [mode, setMode] = useState('connecting');
  useEffect(() => {
    let es;
    let poll;
    let debounce;
    const fire = () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => cb.current(), 250);
    };
    const startPoll = () => {
      if (poll) return;
      setMode('polling');
      poll = setInterval(() => cb.current(), 5000);
    };
    if ('EventSource' in window) {
      es = new EventSource('/api/public/stream');
      es.onopen = () => {
        setMode('live');
        if (poll) { clearInterval(poll); poll = null; }
      };
      es.addEventListener('tool.updated', fire);
      es.addEventListener('summary.updated', fire);
      es.onerror = () => startPoll();
    } else startPoll();
    return () => {
      es?.close();
      clearInterval(poll);
      clearTimeout(debounce);
    };
  }, []);
  return mode;
}
