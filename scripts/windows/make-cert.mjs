// CA lokal + sertifikat server untuk HTTPS di LAN. CA dibuat sekali; sertifikat server boleh diperbarui
// tanpa memasang ulang CA di setiap perangkat.
// Pemakaian: node scripts/windows/make-cert.mjs <folder> <hostname> <ip> [<ip lain>...]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const selfsigned = require('selfsigned');
const [dir, host, ...ips] = process.argv.slice(2);
if (!dir || !host || !ips.length || !ips.every((i) => net.isIP(i))) {
  console.error('Pemakaian: make-cert.mjs <folder> <hostname> <ip> [...]');
  process.exit(1);
}
const file = (n) => path.join(dir, n);
const DAY = 86_400_000;
const span = (days) => ({ notBeforeDate: new Date(Date.now() - DAY), notAfterDate: new Date(Date.now() + days * DAY) });
fs.mkdirSync(dir, { recursive: true });

if (!fs.existsSync(file('ca.key'))) {
  const ca = await selfsigned.generate([{ name: 'commonName', value: `TMS Local CA ${host}` }], {
    keySize: 2048,
    algorithm: 'sha256',
    ...span(3650),
    extensions: [
      { name: 'basicConstraints', cA: true, critical: true },
      { name: 'keyUsage', keyCertSign: true, cRLSign: true, critical: true },
    ],
  });
  fs.writeFileSync(file('ca.key'), ca.private, { mode: 0o600 });
  fs.writeFileSync(file('ca.crt'), ca.cert);
}
const ca = { key: fs.readFileSync(file('ca.key'), 'utf8'), cert: fs.readFileSync(file('ca.crt'), 'utf8') };
// 397 hari: batas yang diterima browser dan iOS untuk sertifikat server
const server = await selfsigned.generate([{ name: 'commonName', value: host }], {
  keySize: 2048,
  algorithm: 'sha256',
  ...span(396),
  ca,
  extensions: [
    { name: 'basicConstraints', cA: false },
    { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
    { name: 'extKeyUsage', serverAuth: true },
    { name: 'subjectAltName', altNames: [{ type: 2, value: host }, ...ips.map((ip) => ({ type: 7, ip }))] },
  ],
});
fs.writeFileSync(file('tms.key'), server.private, { mode: 0o600 });
fs.writeFileSync(file('tms.crt'), server.cert);
console.log(`Sertifikat server: ${file('tms.crt')}\nPasang di perangkat: ${file('ca.crt')}`);
