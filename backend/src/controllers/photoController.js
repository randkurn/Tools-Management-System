import * as photoService from '../services/photoService.js';

function send(res, { data, mime }, cache) {
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', cache);
  res.send(data);
}

// Isi foto per ID tidak pernah berubah, jadi aman di-cache browser staf
export const get = async (req, res) => send(res, await photoService.readPhoto(req.valid.params.id), 'private, max-age=31536000, immutable');
export const publicTool = async (req, res) => send(res, await photoService.readPublicToolPhoto(req.valid.params.code), 'public, max-age=3600');
