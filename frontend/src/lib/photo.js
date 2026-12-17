const MAX_SIDE = 1280;

// Perkecil foto di perangkat sebelum dikirim. Gambar digambar ulang, jadi data lokasi (EXIF) ikut hilang.
export async function fileToPhoto(file) {
  let bmp;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('File ini tidak bisa dibaca sebagai foto. Gunakan JPG, PNG, atau WebP.');
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * scale));
  c.height = Math.max(1, Math.round(bmp.height * scale));
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL('image/jpeg', 0.8);
}

export const photoUrl = (id) => (id ? `/api/photos/${id}` : null);
