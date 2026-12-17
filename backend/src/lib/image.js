import { invalid } from './errors.js';

export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
export const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// Jenis file ditentukan dari isi, bukan dari label yang dikirim klien
export function sniffImage(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export function decodePhoto(dataUrl) {
  const data = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
  if (data.length > MAX_PHOTO_BYTES) throw invalid('Ukuran foto maksimal 3 MB');
  const mime = sniffImage(data);
  if (!mime) throw invalid('File foto tidak valid. Gunakan JPG, PNG, atau WebP.');
  return { data, mime };
}
