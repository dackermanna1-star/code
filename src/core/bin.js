// Binary data. Some hosts won't serve .bin files to everyone; with <html data-bin="txt"> the same bytes come as base64 text (made by tools/hosted.py).
export async function loadBin(url) {
  const txt = document.documentElement.dataset.bin === 'txt', r = await fetch(txt ? url.replace(/\.bin$/, '.txt') : url); if (!r.ok) throw new Error(url + ' ' + r.status); if (!txt) return r.arrayBuffer();
  const s = await r.text(); if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s).buffer; const b = atob(s), n = b.length, a = new Uint8Array(n); for (let i = 0; i < n; i++)a[i] = b.charCodeAt(i); return a.buffer;
}
