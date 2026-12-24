// Menjalankan aplikasi dengan HTTPS di jaringan lokal supaya bisa dibuka dari HP, termasuk kameranya.
// Pemakaian: npm run lan   (untuk uji coba; server produksi memakai Nginx, lihat README)
import { spawnSync } from 'node:child_process';
import crypto, { X509Certificate } from 'node:crypto';
import dgram from 'node:dgram';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'backend', 'package.json'));
const dir = path.join(root, 'backend', 'var', 'tls');
const port = Number(process.env.LAN_PORT || 8443);
const fail = (msg) => { console.error(msg); process.exit(1); };

// Alamat kartu jaringan yang dipakai keluar (Wi-Fi/LAN, bukan adaptor virtual). UDP connect tidak mengirim data.
const lanIp = () => new Promise((resolve) => {
  const s = dgram.createSocket('udp4');
  s.once('error', () => { s.close(); resolve(null); });
  s.connect(53, '192.0.2.1', () => { const { address } = s.address(); s.close(); resolve(address); });
});
const isOpen = (p, host) => new Promise((resolve) => {
  const s = net.connect({ port: p, host, timeout: 1000 });
  s.once('connect', () => { s.destroy(); resolve(true); });
  s.once('timeout', () => { s.destroy(); resolve(false); });
  s.once('error', () => resolve(false));
});

async function certificate(ip) {
  const cert = path.join(dir, 'lan.crt');
  const key = path.join(dir, 'lan.key');
  if (fs.existsSync(cert) && fs.existsSync(key)) {
    const c = new X509Certificate(fs.readFileSync(cert));
    if (c.checkIP(ip) && new Date(c.validTo) > new Date(Date.now() + 7 * 86_400_000)) return { cert, key };
  }
  const selfsigned = require('selfsigned');
  const now = new Date();
  const pem = await selfsigned.generate([{ name: 'commonName', value: 'Tool Management System (LAN)' }], {
    keySize: 2048,
    algorithm: 'sha256',
    notBeforeDate: new Date(now.getTime() - 86_400_000),
    notAfterDate: new Date(now.getTime() + 365 * 86_400_000),
    extensions: [
      { name: 'basicConstraints', cA: false },
      { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
      { name: 'extKeyUsage', serverAuth: true },
      { name: 'subjectAltName', altNames: [{ type: 7, ip }, { type: 7, ip: '127.0.0.1' }, { type: 2, value: 'localhost' }] },
    ],
  });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(key, pem.private, { mode: 0o600 });
  fs.writeFileSync(cert, pem.cert);
  return { cert, key };
}

const ip = await lanIp();
if (!ip) fail('Laptop tidak terhubung ke jaringan. Sambungkan Wi-Fi atau hotspot lalu ulangi.');
if (await isOpen(port, '127.0.0.1')) fail(`Port ${port} sudah dipakai. Tutup "npm run lan" yang masih berjalan di jendela lain.`);

const { cert, key } = await certificate(ip);
const url = `https://${ip}:${port}`;
Object.assign(process.env, {
  HOST: '0.0.0.0', PORT: String(port), TLS_CERT_FILE: cert, TLS_KEY_FILE: key,
  COOKIE_SECURE: 'true', HSTS: 'false', TRUST_PROXY: 'false', APP_BASE_URL: url,
});
const { config } = await import('../backend/src/config.js');
// Rahasia contoh dari .env.example tidak dipakai saat aplikasi terbuka ke jaringan
if (config.sessionSecret.length < 32 || config.sessionSecret.startsWith('ganti-')) {
  const f = path.join(dir, 'session-secret');
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(48).toString('base64url'), { mode: 0o600 });
  config.sessionSecret = fs.readFileSync(f, 'utf8').trim();
}

const dbUrl = new URL(config.databaseUrl);
if (!(await isOpen(Number(dbUrl.port || 5432), dbUrl.hostname))) fail(`Database di ${dbUrl.host} tidak menyala. Jalankan "npm run db:local" lalu ulangi "npm run lan".`);

console.log('Menyiapkan tampilan web...');
const build = spawnSync('npm run build', { cwd: root, shell: true, encoding: 'utf8' });
if (build.status !== 0) fail(`Build gagal:\n${build.stdout}\n${build.stderr}`);

await import('../backend/src/server.js');
const QR = require('qrcode');
console.log(await QR.toString(url, { type: 'terminal', small: true }));
console.log(`Buka di HP (Wi-Fi yang sama) : ${url}`);
console.log(`Buka di laptop ini           : https://localhost:${port}`);
console.log('Browser akan memperingatkan sertifikat buatan sendiri. Pilih Lanjutkan. Tekan Ctrl+C untuk berhenti.\n');
