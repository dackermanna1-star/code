import { handle, transfers } from './api.js';
self.onmessage = e => { try { const r = handle(e.data); if (r) self.postMessage(r, transfers(r)); } catch (err) { self.postMessage({ type: 'error', msg: String(err && err.stack || err), req: e.data }); } };
self.postMessage({ type: 'ready' });
