import { useEffect, useState } from 'react';
import { RotateCcw, Check, X, Plus } from 'lucide-react';
import { post, del } from '../../api/client.js';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useNow } from '../../hooks/useNow.js';
import { fmtDateTime } from '../../lib/format.js';
import { computeDue } from '../../lib/due.js';
import { photoUrl } from '../../lib/photo.js';
import { feedbackFail, feedbackOk } from '../../lib/feedback.js';
import { DueField, defaultDue } from '../../components/DueField.jsx';
import { PhotoInput, PhotoView } from '../../components/Photo.jsx';
import { Scanner } from '../../components/Scanner.jsx';
import { Stepper, ResultCard } from '../../components/Stepper.jsx';
import { AssetCode, Button, Dl, Field, Input, PageHeader, Panel, StatusBadge } from '../../components/ui.jsx';

const STEP_LABEL = ['QR Tool Master', 'QR User', 'QR Tool'];
const PROMPT = ['Scan QR Tool Master Anda', 'Scan QR user peminjam', 'Scan QR tool yang dipinjam'];

function SlotMeter({ used, max }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex gap-1" aria-hidden="true">
        {Array.from({ length: max }, (_, i) => (
          <span key={i} className={`h-4 w-6 ${i < used ? (used >= max ? 'bg-st-overdue' : 'bg-ink') : 'border border-line-strong bg-card'}`} />
        ))}
      </div>
      <span className="font-mono text-[13px] tnum">{used}/{max} slot</span>
    </div>
  );
}

function Countdown({ until, onExpire }) {
  const now = useNow(500);
  const left = Math.max(0, Math.floor((new Date(until) - now) / 1000));
  useEffect(() => { if (left === 0) onExpire(); }, [left, onExpire]);
  const mm = String(Math.floor(left / 60)).padStart(1, '0');
  const ss = String(left % 60).padStart(2, '0');
  return (
    <span className={`font-mono text-[28px] leading-none tnum ${left < 60 ? 'text-danger-ink' : 'text-ink'}`} aria-live="off">{mm}:{ss}</span>
  );
}

export default function BorrowPage() {
  const { user: me } = useAuth();
  const [step, setStep] = useState(0);
  const [tmQr, setTmQr] = useState(null);
  const [borrower, setBorrower] = useState(null); // { qr, info }
  const [hold, setHold] = useState(null);
  const [done, setDone] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState(null);
  const [due, setDue] = useState(null); // dipertahankan saat meminjamkan tool lain ke user yang sama

  const reset = (keepUser = false) => {
    setError(null);
    setDone(null);
    setHold(null);
    setNotes('');
    setPhoto(null);
    if (keepUser && tmQr && borrower) { setStep(2); return; }
    setStep(0);
    setTmQr(null);
    setBorrower(null);
    setDue(null);
  };

  const fail = (e) => {
    feedbackFail();
    setError(e);
  };

  const onScan = async (text) => {
    setError(null);
    setBusy(true);
    try {
      if (step === 0) {
        const { data } = await post('/qr/resolve', { token: text, expected_type: 'tool_master' });
        if (data.entity.id !== me.id) throw Object.assign(new Error('QR Tool Master tidak cocok dengan akun yang sedang login'), { code: 'TM_MISMATCH' });
        setTmQr(text);
        setStep(1);
      } else if (step === 1) {
        const { data } = await post('/borrow/token/validate', { user_qr: text });
        if (!data.allowed) {
          setBorrower({ qr: text, info: data });
          throw Object.assign(new Error(data.reason), { code: data.user.account_status !== 'active' ? 'USER_INACTIVE' : 'LIMIT_REACHED' });
        }
        setBorrower({ qr: text, info: data });
        setStep(2);
      } else if (step === 2) {
        const { data } = await post('/borrow/validate', { tm_qr: tmQr, user_qr: borrower.qr, tool_qr: text });
        setHold(data);
        setPhoto(null);
        setDue((d) => d || defaultDue(data.borrow_duration_hours));
        setStep(3);
      }
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    const r = computeDue(due, hold.max_borrow_hours, Date.now());
    if (r.error) { fail({ message: r.error }); return; }
    setError(null);
    setBusy(true);
    try {
      const { data } = await post('/borrow', { transaction_id: hold.transaction_id, notes: notes || undefined, photo, ...r.body });
      feedbackOk();
      setBorrower((b) => ({ ...b, info: { ...b.info, used: hold.slots.used, remaining: hold.slots.remaining, allowed: hold.slots.remaining > 0 } }));
      setDone(data.transaction);
      setHold(null);
      setStep(4);
    } catch (e) {
      fail(e);
      if (e.code === 'PENDING_EXPIRED' || e.code === 'CONFLICT') { setHold(null); setStep(2); }
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (hold) await del(`/borrow/${hold.transaction_id}`).catch(() => {});
    reset(true);
  };

  const expired = () => {
    if (!hold) return;
    fail({ code: 'PENDING_EXPIRED', message: 'Waktu hold 5 menit habis. Tool dikembalikan ke Available, scan ulang tool.' });
    setHold(null);
    setStep(2);
  };

  const stepState = (i) => (step > i ? 'done' : step === i ? (error ? 'error' : 'current') : 'todo');
  const steps = [
    { label: STEP_LABEL[0], state: stepState(0), detail: tmQr ? me.full_name : null },
    { label: STEP_LABEL[1], state: stepState(1), detail: borrower?.info?.user?.full_name },
    { label: STEP_LABEL[2], state: step >= 3 ? 'done' : stepState(2), detail: hold?.tool?.tool_code || done?.tool_code },
  ];

  return (
    <>
      <PageHeader title="Peminjaman" sub="Scan QR Tool Master, QR user, lalu QR tool. Konfirmasi dalam 5 menit setelah validasi." />
      <div className="flex flex-col gap-5">
        <Stepper steps={steps} />
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
          <Panel title={step <= 2 ? PROMPT[step] : step === 3 ? 'Periksa lalu konfirmasi' : 'Transaksi selesai'}>
            <div className="flex flex-col gap-4">
              {error && (
                <ResultCard ok={false} title={error.code === 'LIMIT_REACHED' ? 'Borrowing Limit Reached' : 'Ditolak'}>
                  {error.message}
                </ResultCard>
              )}
              {step <= 2 && <Scanner key={step} onScan={onScan} busy={busy} prompt={PROMPT[step]} />}

              {step === 3 && hold && (
                <div className="flex flex-col gap-5">
                  <ResultCard ok title="Validasi lolos. Tool ditahan untuk transaksi ini.">Tool berstatus Pending sampai Anda konfirmasi atau hold habis.</ResultCard>
                  <div className="flex flex-wrap items-center justify-between gap-4 border border-line px-4 py-3">
                    <span className="text-sm text-ink-2">Sisa waktu hold</span>
                    <Countdown until={hold.expires_at} onExpire={expired} />
                  </div>
                  <Dl items={[
                    ['Tool', <span key="t"><AssetCode code={hold.tool.tool_code} /> {hold.tool.name}</span>],
                    ['Peminjam', `${hold.user.full_name} (${hold.user.user_code}) · ${hold.user.department}`],
                    ['Slot setelah pinjam', <SlotMeter key="s" used={hold.slots.used} max={hold.slots.max} />],
                  ]} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <PhotoView title="Foto barang" alt={`Foto barang ${hold.tool.tool_code}`} src={photoUrl(hold.tool.photo_id)} />
                    <PhotoView title="Kondisi terakhir" alt={`Kondisi terakhir ${hold.tool.tool_code}`} src={photoUrl(hold.tool.last_photo?.id)}
                      caption={hold.tool.last_photo && `${hold.tool.last_photo.kind === 'return' ? 'Saat dikembalikan' : 'Saat dipinjam'} ${hold.tool.last_photo.user_name}, ${fmtDateTime(hold.tool.last_photo.created_at)}`} />
                  </div>
                  <PhotoInput label="Foto kondisi saat dipinjam" value={photo} onChange={setPhoto} hint="Wajib. Pastikan seluruh alat terlihat jelas." />
                  {due && <DueField value={due} onChange={setDue} maxHours={hold.max_borrow_hours} />}
                  <Field label="Catatan (opsional)">
                    <Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} placeholder="Mis. untuk perbaikan conveyor lini 2" />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="primary" size="lg" icon={Check} loading={busy} disabled={!photo || !due || !!computeDue(due, hold.max_borrow_hours, Date.now()).error} onClick={confirm}>Konfirmasi peminjaman</Button>
                    <Button size="lg" icon={X} onClick={cancel} disabled={busy}>Batal</Button>
                  </div>
                  {!photo && <p className="text-[13px] text-ink-3">Lampirkan foto kondisi alat sebelum konfirmasi.</p>}
                </div>
              )}

              {step === 4 && done && (
                <div className="flex flex-col gap-5">
                  <div className="enter bg-st-available px-5 py-5 text-white">
                    <p className="text-[20px] font-medium">Tool berhasil dipinjam</p>
                    <p className="mt-1 text-white/90">{done.tool_code} {done.tool_name} untuk {done.user_name}</p>
                  </div>
                  <Dl items={[
                    ['Kode transaksi', <span key="c" className="font-mono">{done.txn_code}</span>],
                    ['Dipinjam', fmtDateTime(done.borrowed_at)],
                    ['Batas kembali', fmtDateTime(done.due_at)],
                    ['Diotorisasi', me.full_name],
                  ]} />
                  <div className="flex flex-wrap gap-2">
                    <Button variant="primary" icon={Plus} onClick={() => reset(true)}>Pinjamkan tool lain ke {done.user_name}</Button>
                    <Button icon={RotateCcw} onClick={() => reset(false)}>Transaksi baru</Button>
                  </div>
                </div>
              )}
            </div>
          </Panel>

          <Panel title="Ringkasan">
            <div className="flex flex-col gap-4 text-sm">
              <div>
                <p className="text-[13px] text-ink-3">Tool Master</p>
                <p className="mt-0.5 font-medium">{tmQr ? `${me.full_name} (${me.username})` : 'Belum dipindai'}</p>
              </div>
              <div>
                <p className="text-[13px] text-ink-3">Peminjam</p>
                {borrower?.info ? (
                  <div className="mt-0.5 flex flex-col gap-2">
                    <p className="font-medium">{borrower.info.user.full_name} <span className="font-mono text-[12px] text-ink-3">{borrower.info.user.user_code}</span></p>
                    <p className="text-ink-3">{borrower.info.user.department}</p>
                    <SlotMeter used={hold ? hold.slots.used : borrower.info.used} max={borrower.info.max} />
                  </div>
                ) : <p className="mt-0.5 text-ink-3">Belum dipindai</p>}
              </div>
              <div>
                <p className="text-[13px] text-ink-3">Tool</p>
                {hold ? (
                  <p className="mt-0.5 flex items-center gap-2"><AssetCode code={hold.tool.tool_code} />{hold.tool.name}</p>
                ) : <p className="mt-0.5 text-ink-3">Belum dipindai</p>}
                {hold && <div className="mt-2"><StatusBadge status="pending_authorization" size="sm" /></div>}
              </div>
              {step > 0 && step < 4 && (
                <Button size="sm" variant="ghost" icon={RotateCcw} onClick={cancel} className="self-start">Mulai ulang</Button>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
