import { useId, useRef, useState } from 'react';
import { Camera, ImageOff, ImagePlus } from 'lucide-react';
import { fileToPhoto } from '../lib/photo.js';
import { Button, Dialog, Ico } from './ui.jsx';

// Foto tersimpan dengan keterangan. Klik untuk memperbesar.
export function PhotoView({ src, alt, title, caption, empty = 'Belum ada foto' }) {
  const [open, setOpen] = useState(false);
  return (
    <figure className="flex min-w-0 flex-col gap-1.5">
      {title && <span className="text-[13px] font-medium text-ink-2">{title}</span>}
      {src ? (
        <button type="button" onClick={() => setOpen(true)} aria-label={`Perbesar ${alt}`} className="block w-full border border-line bg-sunken hover:border-line-strong">
          <img src={src} alt={alt} loading="lazy" className="aspect-[4/3] w-full object-contain" />
        </button>
      ) : (
        <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 border border-dashed border-line-strong px-2 text-center text-[13px] text-ink-3">
          <Ico as={ImageOff} size={20} /><span className="max-w-full break-words">{empty}</span>
        </div>
      )}
      {caption && <figcaption className="text-[12px] text-ink-3">{caption}</figcaption>}
      <Dialog open={open} onClose={() => setOpen(false)} title={title || alt} width="max-w-4xl">
        <img src={src} alt={alt} className="max-h-[74vh] w-full object-contain" />
      </Dialog>
    </figure>
  );
}

export function PhotoThumb({ src, size = 'h-9 w-12' }) {
  return src
    ? <img src={src} alt="" loading="lazy" className={`${size} shrink-0 border border-line bg-sunken object-cover`} />
    : <span className={`${size} inline-flex shrink-0 items-center justify-center border border-line bg-raised text-ink-3`}><Ico as={ImageOff} size={14} /></span>;
}

// Ambil foto dengan kamera (perangkat sentuh) atau pilih file
export function PhotoInput({ label, value, onChange, current, hint, required = true }) {
  const id = useId();
  const cam = useRef(null);
  const file = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    setErr(null);
    try { onChange(await fileToPhoto(f)); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  const shown = value || current;
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
      <span id={id} className="text-[13px] font-medium text-ink-2">{label}{required && <span className="text-danger-ink"> *</span>}</span>
      <div className="flex flex-wrap items-start gap-3">
        {shown && <img src={shown} alt={`Pratinjau ${label}`} className="aspect-[4/3] w-48 border border-line bg-sunken object-contain" />}
        <div className="flex flex-col items-start gap-2">
          <Button icon={Camera} loading={busy} onClick={() => cam.current.click()} className="pointer-fine:hidden">{shown ? 'Foto ulang' : 'Ambil foto'}</Button>
          <Button icon={ImagePlus} loading={busy} onClick={() => file.current.click()}>{shown ? 'Ganti file foto' : 'Pilih file foto'}</Button>
          {err ? <span className="text-[13px] text-danger-ink" role="alert">{err}</span> : hint && <span className="text-[12px] text-ink-3">{hint}</span>}
        </div>
      </div>
      <input ref={cam} type="file" accept="image/*" capture="environment" onChange={pick} className="hidden" tabIndex={-1} />
      <input ref={file} type="file" accept="image/*" onChange={pick} className="hidden" tabIndex={-1} aria-label={label} />
    </div>
  );
}
