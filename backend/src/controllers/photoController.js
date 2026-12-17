import * as photoService from '../services/photoService.js';
import * as archive from '../services/photoArchiveService.js';
import { audit, ctxFrom } from '../lib/audit.js';
import { ok, noContent } from '../lib/response.js';

function send(res, { data, mime }, cache) {
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', cache);
  res.send(data);
}

// Isi foto per ID tidak pernah berubah, jadi aman di-cache browser staf
export const get = async (req, res) => send(res, await photoService.readPhoto(req.valid.params.id), 'private, max-age=31536000, immutable');
export const publicTool = async (req, res) => send(res, await photoService.readPublicToolPhoto(req.valid.params.code), 'public, max-age=3600');

export const storage = async (req, res) => ok(res, await archive.storageInfo());
export const runMaintenance = async (req, res) => ok(res, await archive.runPhotoMaintenance(ctxFrom(req)));
export async function downloadArchive(req, res) {
  const { name } = req.valid.params;
  const file = await archive.getArchive(name);
  await audit(null, ctxFrom(req), 'PHOTO_ARCHIVE_DOWNLOADED', 'photos', null, null, { name });
  res.download(file, name, { dotfiles: 'allow' });
}
export async function removeArchive(req, res) {
  await archive.deleteArchive(ctxFrom(req), req.valid.params.name);
  noContent(res);
}
