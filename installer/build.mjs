// Merakit folder flashdisk: TMS-Setup-vX.Y.Z.exe + prasyarat/ + paket update. Jalan di Windows atau Linux.
// Pemakaian: node installer/build.mjs v1.1.0   (yang dipaket adalah commit HEAD)
import { execFileSync, execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = process.argv[2];
if (!/^v\d+\.\d+\.\d+$/.test(version || '')) throw new Error('Pemakaian: node installer/build.mjs v1.1.0');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tms-build-'));
const app = path.join(tmp, 'app');
const payload = path.join(tmp, 'payload');
const out = path.join(root, 'usb');
for (const d of [app, path.join(payload, 'scripts'), path.join(out, 'prasyarat')]) fs.mkdirSync(d, { recursive: true });

// git archive: hanya file yang ter-commit, jadi .env dan data lokal tidak ikut
execFileSync('git', ['-C', root, 'archive', '--format=tar', '-o', path.join(tmp, 'src.tar'), 'HEAD']);
execFileSync('tar', ['-xf', 'src.tar', '-C', 'app'], { cwd: tmp });
const npm = (args) => execSync(`npm ${args} --no-audit --no-fund`, { cwd: app, stdio: 'inherit' });
npm('ci');
execSync('npm run build', { cwd: app, stdio: 'inherit' });
npm('ci --omit=dev');
fs.writeFileSync(path.join(app, 'RELEASE'), version);

const { ZipFile } = createRequire(path.join(app, 'backend', 'package.json'))('yazl');
const zip = new ZipFile();
const zipPath = path.join(payload, `tms-${version}.zip`);
const done = new Promise((res, rej) => zip.outputStream.pipe(fs.createWriteStream(zipPath)).on('close', res).on('error', rej));
(function add(dir) {
  for (const e of fs.readdirSync(path.join(app, dir), { withFileTypes: true })) {
    const rel = dir ? `${dir}/${e.name}` : e.name;
    // Link workspace dan shim .bin tidak dipakai di server
    if (e.isSymbolicLink() || e.name === '.bin') continue;
    if (e.isDirectory()) add(rel);
    else zip.addFile(path.join(app, rel), rel);
  }
})('');
zip.end();
await done;
const hash = crypto.createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex');
fs.writeFileSync(`${zipPath}.sha256`, `${hash}  tms-${version}.zip\n`);

for (const f of fs.readdirSync(path.join(app, 'scripts', 'windows'))) {
  if (f.endsWith('.ps1')) fs.copyFileSync(path.join(app, 'scripts', 'windows', f), path.join(payload, 'scripts', f));
}
const docs = ['INSTALASI_SATU_HARI.md', 'TROUBLESHOOTING.md', 'PT_INSTALLATION_CHECKLIST.md', 'PT_OPERATOR_GUIDE.md'];
for (const f of docs) for (const to of [payload, out]) fs.copyFileSync(path.join(app, 'docs', f), path.join(to, f));
for (const f of [`tms-${version}.zip`, `tms-${version}.zip.sha256`]) fs.copyFileSync(path.join(payload, f), path.join(out, f));
fs.copyFileSync(path.join(app, 'installer', 'prasyarat.txt'), path.join(out, 'prasyarat', 'BACA-DULU.txt'));

const exe = path.join(out, `TMS-Setup-${version}.exe`);
const makensis = process.env.MAKENSIS || (process.platform === 'win32' ? 'C:/Program Files (x86)/NSIS/makensis.exe' : 'makensis');
const D = process.platform === 'win32' ? '/' : '-';
execFileSync(makensis, [`${D}V2`, `${D}DVERSION=${version}`, `${D}DOUTFILE=${exe}`, `${D}DPAYLOAD=${payload}`, path.join(app, 'installer', 'tms-setup.nsi')], { stdio: 'inherit' });
const sums = fs.readdirSync(out).filter((f) => /\.(exe|zip)$/.test(f))
  .map((f) => `${crypto.createHash('sha256').update(fs.readFileSync(path.join(out, f))).digest('hex')}  ${f}`);
fs.writeFileSync(path.join(out, 'SHA256SUMS.txt'), `${sums.join('\n')}\n`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nSiap disalin ke flashdisk: ${out}\nIsi dulu folder prasyarat.`);
