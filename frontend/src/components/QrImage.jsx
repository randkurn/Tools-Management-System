import { useState } from 'react';
import { flushSync } from 'react-dom';
import { Download, Printer } from 'lucide-react';
import { Button } from './ui.jsx';
import { download } from '../api/client.js';

// Pratinjau QR + unduh PNG/SVG + cetak label (kode + nama), ukuran cetak 30 mm (minimal 2 x 2 cm)
export function QrImage({ src, code, name, version, size = 200 }) {
  const [err, setErr] = useState(false);
  const [printing, setPrinting] = useState(false);
  const url = `${src}${src.includes('?') ? '&' : '?'}v=${encodeURIComponent(version || '')}`;
  const printLabel = () => {
    flushSync(() => setPrinting(true));
    const done = () => { setPrinting(false); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
  };
  return (
    <div className="flex flex-wrap items-start gap-4">
      <div className="border border-line-strong bg-white p-2" style={{ width: size + 18, height: size + 18 }}>
        {!err ? <img src={url} alt={`QR ${code}`} width={size} height={size} onError={() => setErr(true)} className="[image-rendering:pixelated]" />
          : <p className="p-4 text-sm text-ink-3">QR tidak tersedia</p>}
      </div>
      <div className="no-print flex flex-col gap-2">
        <Button size="sm" icon={Download} onClick={() => download(src.replace(/^\/api/, ''), { format: 'png', download: 1 })}>Unduh PNG</Button>
        <Button size="sm" icon={Download} onClick={() => download(src.replace(/^\/api/, ''), { format: 'svg', download: 1 })}>Unduh label SVG</Button>
        <Button size="sm" icon={Printer} onClick={printLabel}>Cetak label</Button>
      </div>
      {printing && (
        <div className="print-label">
          <img src={url} alt="" style={{ width: '30mm', height: '30mm' }} />
          <b>{code}</b>
          <span>{name}</span>
        </div>
      )}
    </div>
  );
}
