// Binary data. Some hosts won't serve .bin files to everyone, or limit how many files a page may have: with <html data-bin="txt"> the same bytes come as base64, the models in a few packs (made by tools/hosted.py).
const unb = s => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s).buffer; const b = atob(s), n = b.length, a = new Uint8Array(n); for (let i = 0; i < n; i++)a[i] = b.charCodeAt(i); return a.buffer; };
const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r; }; const packs = {};
export async function loadBin(url) {
  if (document.documentElement.dataset.bin !== 'txt') return (await get(url)).arrayBuffer(); const m = url.match(/^(.*\/models)\/([^/]+)\.bin$/); if (!m) return unb(await (await get(url.replace(/\.bin$/, '.txt'))).text());
  const at = await (packs.at ||= get(m[1] + '/packs.json').then(r => r.json())), n = at[m[2]]; if (n === undefined) throw new Error('no model ' + m[2]); const p = await (packs[n] ||= get(`${m[1]}/pack${n}.json`).then(r => r.json())); return unb(p[m[2]]);
}
