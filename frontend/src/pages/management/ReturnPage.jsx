import { useState } from 'react';
import { Check, RotateCcw, ThumbsUp, Wrench } from 'lucide-react';
import { post } from '../../api/client.js';
import { useAuth } from '../../hooks/useAuth.jsx';
import { fmtDateTime, fmtDurationLong } from '../../lib/format.js';
import { photoUrl } from '../../lib/photo.js';
import { feedbackFail, feedbackOk } from '../../lib/feedback.js';
import { PhotoInput, PhotoView } from '../../components/Photo.jsx';
import { Scanner } from '../../components/Scanner.jsx';
import { Stepper, ResultCard } from '../../components/Stepper.jsx';
import { AssetCode, Button, Dl, Field, Ico, Input, PageHeader, Panel, TxnBadge } from '../../components/ui.jsx';

export default function ReturnPage() {
  const { user: me } = useAuth();
  const [step, setStep] = useState(0);
  const [tmQr, setTmQr] = useState(null);
  const [txn, setTxn] = useState(null);
  const [condition, setCondition] = useState('');
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState(null);
  const [done, setDone] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const reset = (keepTm = true) => {
    setError(null);
    setTxn(null);
    setCondition('');
    setNotes('');
    setPhoto(null);
    setDone(null);
    if (keepTm && tmQr) setStep(1);
    else { setStep(0); setTmQr(null); }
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
      } else {
        const { data } = await post('/return/validate', { tm_qr: tmQr, tool_qr: text });
        setTxn(data.transaction);
        setStep(2);
      }
    } catch (e) {
      feedbackFail();
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    try {
      const { data } = await post('/return', { transaction_id: txn.id, condition, notes: notes || undefined, photo });
      feedbackOk();
      setDone({ ...data, txn });
      setStep(3);
    } catch (e) {
      feedbackFail();
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const st = (i) => (step > i ? 'done' : step === i ? (error ? 'error' : 'current') : 'todo');
  const steps = [
    { label: 'QR Tool Master', state: st(0), detail: tmQr ? me.full_name : null },
    { label: 'QR Tool', state: st(1), detail: txn?.tool_code },
    { label: 'Cek kondisi dan foto', state: step >= 3 ? 'done' : step === 2 ? 'current' : 'todo', detail: condition ? (condition === 'good' ? 'Baik' : 'Rusak') : null },
  ];

  return (
    <>
      <PageHeader title="Pengembalian" sub="Scan QR Tool Master dan QR tool, periksa fisik alat, pilih kondisi, ambil foto, lalu konfirmasi." />
      <div className="flex flex-col gap-5">
        <Stepper steps={steps} />
        <Panel title={step === 0 ? 'Scan QR Tool Master Anda' : step === 1 ? 'Scan QR tool yang dikembalikan' : step === 2 ? 'Periksa kondisi alat' : 'Pengembalian tercatat'}>
          <div className="flex max-w-3xl flex-col gap-4">
            {error && <ResultCard ok={false} title="Ditolak">{error.message}</ResultCard>}
            {step <= 1 && <Scanner key={step} onScan={onScan} busy={busy} prompt={step === 0 ? 'Scan QR Tool Master Anda' : 'Scan QR tool'} />}

            {step === 2 && txn && (
              <div className="flex flex-col gap-5">
                {txn.overdue_minutes > 0 && (
                  <ResultCard ok={false} title={`Terlambat ${fmtDurationLong(txn.overdue_minutes)}`}>Durasi keterlambatan disimpan permanen saat pengembalian dikonfirmasi.</ResultCard>
                )}
                <Dl items={[
                  ['Tool', <span key="t"><AssetCode code={txn.tool_code} /> {txn.tool_name}</span>],
                  ['Status', <TxnBadge key="s" status={txn.status} />],
                  ['Peminjam', `${txn.user_name} (${txn.user_code}) · ${txn.user_department}`],
                  ['Dipinjam', `${fmtDateTime(txn.borrowed_at)} oleh ${txn.authorized_by_name}`],
                  ['Batas kembali', fmtDateTime(txn.due_at)],
                ]} />
                <div className="max-w-sm">
                  <PhotoView title="Foto saat dipinjam" alt={`Foto ${txn.tool_code} saat dipinjam`} src={photoUrl(txn.borrow_photo_id)} empty="Tidak ada foto saat dipinjam" caption="Bandingkan dengan kondisi alat sekarang" />
                </div>
                <fieldset>
                  <legend className="mb-2 text-[13px] font-medium text-ink-2">Kondisi alat <span className="text-danger-ink">*</span></legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[
                      ['good', 'Baik', 'Tool kembali Available', ThumbsUp, 'border-st-available bg-[#e7f4ec]'],
                      ['damaged', 'Rusak', 'Tool masuk Maintenance, tidak bisa dipinjam', Wrench, 'border-st-maintenance bg-[#f6ece2]'],
                    ].map(([v, l, d, I, on]) => (
                      <label key={v} className={`flex min-h-16 cursor-pointer items-start gap-3 border-2 px-4 py-3 transition-colors duration-150 ${condition === v ? on : 'border-line bg-card hover:border-line-strong'}`}>
                        <input type="radio" name="condition" value={v} checked={condition === v} onChange={() => setCondition(v)} className="mt-1 h-4 w-4 accent-[var(--color-accent)]" />
                        <span>
                          <span className="flex items-center gap-2 font-medium"><Ico as={I} />{l}</span>
                          <span className="block text-[13px] text-ink-3">{d}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <PhotoInput label="Foto kondisi saat dikembalikan" value={photo} onChange={setPhoto} hint="Wajib, baik alat dalam kondisi baik maupun rusak." />
                <Field label={condition === 'damaged' ? 'Keterangan kerusakan' : 'Catatan (opsional)'}>
                  <Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} placeholder={condition === 'damaged' ? 'Mis. kabel probe putus' : ''} />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" size="lg" icon={Check} disabled={!condition || !photo} loading={busy} onClick={confirm}>Konfirmasi pengembalian</Button>
                  <Button size="lg" onClick={() => reset(true)} disabled={busy}>Batal</Button>
                </div>
                {(!condition || !photo) && <p className="text-[13px] text-ink-3">{!condition && !photo ? 'Pilih kondisi alat dan lampirkan foto' : !condition ? 'Pilih kondisi alat' : 'Lampirkan foto kondisi alat'} sebelum konfirmasi.</p>}
              </div>
            )}

            {step === 3 && done && (
              <div className="flex flex-col gap-5">
                <div className={`enter px-5 py-5 text-white ${done.tool_status === 'maintenance' ? 'bg-st-maintenance' : 'bg-st-available'}`}>
                  <p className="text-[20px] font-medium">{done.tool_status === 'maintenance' ? 'Dikembalikan rusak, tool masuk Maintenance' : 'Tool kembali Available'}</p>
                  <p className="mt-1 text-white/90">{done.txn.tool_code} {done.txn.tool_name} dari {done.txn.user_name}. Slot peminjam sudah dilepas.</p>
                </div>
                <Dl items={[
                  ['Dikembalikan', fmtDateTime(done.transaction.returned_at)],
                  ['Terlambat', done.transaction.overdue_minutes ? fmtDurationLong(done.transaction.overdue_minutes) : 'Tidak'],
                  ['Diterima oleh', me.full_name],
                ]} />
                <Button variant="primary" icon={RotateCcw} onClick={() => reset(true)} className="self-start">Pengembalian berikutnya</Button>
              </div>
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}
