import { EventEmitter } from 'node:events';

// Bus event dalam proses untuk SSE dashboard publik dan notifikasi staf.
export const bus = new EventEmitter();
bus.setMaxListeners(500);

export function emitToolChange(tool) {
  if (!tool) return;
  bus.emit('public', { event: 'tool.updated', data: { tool_code: tool.tool_code, status: tool.current_status } });
  bus.emit('public', { event: 'summary.updated', data: {} });
}
export function emitStaff(event, data) {
  bus.emit('staff', { event, data });
}
