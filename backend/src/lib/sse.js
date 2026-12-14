import { bus } from './events.js';

// GET /api/public/stream — Server-Sent Events tanpa data sensitif
export function publicStream(req, res) {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 5000\n\n');
  const send = ({ event, data }) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  const ping = setInterval(() => res.write(': ping\n\n'), 25_000);
  bus.on('public', send);
  req.on('close', () => {
    clearInterval(ping);
    bus.off('public', send);
  });
}
