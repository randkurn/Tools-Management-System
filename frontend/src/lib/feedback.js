// Umpan balik transaksi: suara singkat + getar (Phase 3 Bab 7.5)
let ctx;
function tone(freq, ms, delay = 0) {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.value = 0.05;
    o.connect(g).connect(ctx.destination);
    const t = ctx.currentTime + delay / 1000;
    o.start(t);
    o.stop(t + ms / 1000);
  } catch { /* audio tidak tersedia */ }
}
export function feedbackOk() {
  tone(1320, 90);
  navigator.vibrate?.(60);
}
export function feedbackFail() {
  tone(220, 160);
  tone(180, 220, 180);
  navigator.vibrate?.([80, 60, 80]);
}
export function feedbackScan() {
  tone(980, 50);
}
