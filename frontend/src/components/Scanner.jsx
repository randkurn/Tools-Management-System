import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Keyboard, CornerDownLeft } from 'lucide-react';
import { Button, Ico, Input } from './ui.jsx';
import { feedbackScan } from '../lib/feedback.js';

const secure = typeof window !== 'undefined' && (window.isSecureContext || ['localhost', '127.0.0.1'].includes(window.location.hostname));

// Input QR: kamera (html5-qrcode) + input manual/scanner USB keyboard-wedge (fallback)
export function Scanner({ onScan, disabled, prompt, busy }) {
  const [camera, setCamera] = useState(() => secure && localStorage.getItem('tms.camera') === 'on');
  const [camErr, setCamErr] = useState(null);
  const [manual, setManual] = useState('');
  const inputRef = useRef(null);
  const qrRef = useRef(null);
  const lastRef = useRef({ text: '', at: 0 });
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled || busy;

  useEffect(() => { if (!disabled && !camera) inputRef.current?.focus(); }, [disabled, camera, prompt]);

  useEffect(() => {
    localStorage.setItem('tms.camera', camera ? 'on' : 'off');
    if (!camera) return undefined;
    let stopped = false;
    let inst;
    (async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (stopped) return;
        inst = new Html5Qrcode('qr-reader', { verbose: false });
        qrRef.current = inst;
        await inst.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: (w, h) => { const s = Math.floor(Math.min(w, h) * 0.7); return { width: s, height: s }; } },
          (text) => {
            const now = Date.now();
            if (disabledRef.current) return;
            if (text === lastRef.current.text && now - lastRef.current.at < 2500) return;
            lastRef.current = { text, at: now };
            feedbackScan();
            onScanRef.current(text);
          },
          () => {},
        );
        setCamErr(null);
      } catch (e) {
        setCamErr(String(e?.message || e).includes('Permission') ? 'Izin kamera ditolak. Izinkan kamera di pengaturan browser.' : 'Kamera tidak dapat dibuka. Gunakan input manual atau scanner USB.');
      }
    })();
    return () => {
      stopped = true;
      const i = qrRef.current;
      qrRef.current = null;
      if (i) i.stop().then(() => i.clear()).catch(() => {});
    };
  }, [camera]);

  const submitManual = (e) => {
    e.preventDefault();
    const v = manual.trim();
    if (!v || disabled || busy) return;
    setManual('');
    onScan(v);
  };

  return (
    <div className="flex flex-col gap-3">
      {camera && (
        <div className="relative w-full max-w-[420px] min-w-0 self-start border border-line-strong bg-ink">
          <div id="qr-reader" className="min-h-[300px] w-full" />
          {(disabled || busy) && <div className="absolute inset-0 bg-ink/60" />}
        </div>
      )}
      {camErr && <p className="text-[13px] text-danger-ink">{camErr}</p>}
      <form onSubmit={submitManual} className="flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">{prompt || 'Isi QR'}</span>
          <Ico as={Keyboard} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <Input ref={inputRef} value={manual} onChange={(e) => setManual(e.target.value)} disabled={disabled}
            placeholder={prompt || 'Scan dengan scanner USB atau tempel isi QR'} className="pl-9 font-mono text-[14px]" autoComplete="off" spellCheck={false} />
        </label>
        <Button type="submit" icon={CornerDownLeft} disabled={disabled || !manual.trim()} loading={busy}>Proses</Button>
      </form>
      <div className="flex flex-wrap items-center gap-3">
        {secure ? (
          <Button size="sm" variant="ghost" icon={camera ? CameraOff : Camera} onClick={() => setCamera((c) => !c)}>
            {camera ? 'Matikan kamera' : 'Gunakan kamera'}
          </Button>
        ) : (
          <p className="text-[12px] text-ink-3">Kamera butuh HTTPS. Gunakan scanner USB atau input manual.</p>
        )}
      </div>
    </div>
  );
}
