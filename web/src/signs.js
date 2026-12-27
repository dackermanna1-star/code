// Shop signs drawn from the real business names in OpenStreetMap. One RGB565 atlas per 125 m street cell.
import { FONT } from './textures.js';
import { rng } from './math.js';
export const KIND = 'generic convenience supermarket restaurant ramen sushi izakaya cafe fastfood bar pharmacy hair bank post hotel karaoke clinic dentist juku clothes electronics books laundry police fire fuel estate bicycle florist bakery beauty office school temple shrine public yakiniku curry soba sweets variety car mobile liquor optician game theatre gym department station parking toilet museum massage greengrocer butcher fish kindergarten care embassy rental'.split(' ');
// background, text, accent choices; second list = small print
const P = {
  generic: [[['#f4f2ea', '#23304a', '#b8322a'], ['#22406e', '#ffffff', '#f0c419'], ['#ffffff', '#1d6b4a', '#1d6b4a'], ['#7a1f24', '#fff6e0', '#e8c15a'], ['#fbe14a', '#222222', '#d23b2a']], ['営業中', '年中無休', 'OPEN']],
  convenience: [[['#ffffff', '#0e7a46', '#ea6a26'], ['#1c56a8', '#ffffff', '#ffffff'], ['#ffffff', '#1577c2', '#2fa84f']], ['酒・たばこ', 'ATM', '24時間営業']],
  supermarket: [[['#d8352c', '#ffffff', '#ffe04a'], ['#1b8a45', '#ffffff', '#fff27a']], ['食品館', '生鮮市場']],
  restaurant: [[['#5a1f16', '#ffe9c2', '#d9a441'], ['#fff6df', '#8a2a1c', '#8a2a1c'], ['#223322', '#f7efd6', '#c79a3a']], ['お食事処', '定食', 'ランチ営業中']],
  ramen: [[['#c81e18', '#fff4cf', '#ffd21e'], ['#ffd21e', '#c81e18', '#1c1a19'], ['#1c1a19', '#ffcf3a', '#c81e18']], ['中華そば', 'らーめん', '餃子']],
  sushi: [[['#12305e', '#ffffff', '#d23b2a'], ['#f7f0dc', '#1b1b1b', '#b8322a']], ['鮮魚', '寿司', '海鮮丼']],
  izakaya: [[['#b51f1a', '#fff2d2', '#ffd21e'], ['#1c1a19', '#ffb43a', '#d8352c'], ['#ffcf2e', '#a31612', '#1c1a19'], ['#3a1a10', '#ffd9a0', '#d8352c']], ['居酒屋', '大衆酒場', '生ビール', '飲み放題']],
  cafe: [[['#3a2418', '#f3e3c4', '#c99a5a'], ['#f3ead8', '#3a2418', '#7a4a2a'], ['#1d4032', '#f3ead8', '#f3ead8']], ['COFFEE', '喫茶', '珈琲']],
  fastfood: [[['#d8201c', '#ffffff', '#ffc21a'], ['#ff8a14', '#ffffff', '#1c1a19']], ['お持ち帰り', 'テイクアウト']],
  bar: [[['#1a1024', '#ff7ad0', '#6ae0ff'], ['#0f1830', '#8ae6ff', '#ff5aa8'], ['#2a0c18', '#ffd6e6', '#ff3a7a'], ['#3c1a5c', '#ffe27a', '#ff7ad0']], ['BAR', 'スナック', 'CLUB', 'PUB']],
  pharmacy: [[['#ffd91e', '#d8201c', '#1b4fa0'], ['#ffffff', '#1b7ac2', '#d8201c']], ['くすり', '処方せん受付']],
  hair: [[['#ffffff', '#1c1a19', '#c23a5a'], ['#1c1a19', '#ffffff', '#c9a86a']], ['HAIR', '美容室', 'カット']],
  bank: [[['#1b4fa0', '#ffffff', '#ffffff'], ['#17704a', '#ffffff', '#ffffff'], ['#c0202a', '#ffffff', '#ffffff']], ['ATM', '銀行']],
  post: [[['#d8201c', '#ffffff', '#ffffff']], ['〒', '郵便局']],
  hotel: [[['#2a2a3a', '#f3e0b0', '#c9a86a'], ['#ffffff', '#1d3a6e', '#1d3a6e'], ['#6a1a5a', '#ffe6f4', '#ffd21e']], ['HOTEL', 'ご宿泊']],
  karaoke: [[['#e6322a', '#ffffff', '#ffe04a'], ['#5a1fa0', '#ffe04a', '#6ae0ff'], ['#1a9a4a', '#ffffff', '#ffe04a']], ['カラオケ', '24H']],
  clinic: [[['#ffffff', '#1e6a96', '#1e9a7a'], ['#e9f6f4', '#17604a', '#17604a']], ['内科', '診療中', '皮膚科']],
  dentist: [[['#ffffff', '#1b7ac2', '#3ab0d0'], ['#1b7ac2', '#ffffff', '#ffffff']], ['歯科', '予約制']],
  juku: [[['#1b4fa0', '#ffffff', '#ffd21e'], ['#ffd21e', '#1b3a7a', '#d8201c'], ['#d8201c', '#ffffff', '#ffd21e']], ['学習塾', '個別指導', '無料体験']],
  clothes: [[['#ffffff', '#1c1a19', '#1c1a19'], ['#1c1a19', '#ffffff', '#ffffff'], ['#c9b79a', '#2a2420', '#2a2420']], ['SALE', 'NEW']],
  electronics: [[['#d8201c', '#ffffff', '#ffe04a'], ['#ffe04a', '#d8201c', '#1b4fa0'], ['#1b4fa0', '#ffffff', '#ffe04a']], ['電子部品', 'PC', '激安', '免税']],
  books: [[['#1f5a3a', '#ffffff', '#e8c15a'], ['#f7f0dc', '#6a2a1c', '#6a2a1c']], ['書店', '古本']],
  laundry: [[['#3aa0d8', '#ffffff', '#ffffff'], ['#ffffff', '#1b7ac2', '#ff8a14']], ['クリーニング', 'コインランドリー']],
  fuel: [[['#e6322a', '#ffffff', '#ffffff'], ['#ff7a14', '#ffffff', '#ffffff']], ['セルフ', 'レギュラー']],
  estate: [[['#1b8a45', '#ffffff', '#ffe04a'], ['#ffe04a', '#1c1a19', '#d8201c'], ['#1b4fa0', '#ffffff', '#ffffff']], ['賃貸', '不動産', '空室あり']],
  beauty: [[['#f7dfe6', '#a03a5a', '#a03a5a'], ['#ffffff', '#6a4a7a', '#c9a86a']], ['NAIL', 'エステ']],
  yakiniku: [[['#1c1a19', '#ff5a2a', '#ffcf3a'], ['#a31612', '#ffffff', '#1c1a19']], ['焼肉', 'ホルモン']],
  soba: [[['#2a2a3a', '#f7f0dc', '#c79a3a'], ['#f7f0dc', '#1c1a19', '#8a2a1c']], ['そば', 'うどん']],
  curry: [[['#ffc21a', '#6a2a1c', '#6a2a1c']], ['カレー', 'CURRY']],
  game: [[['#e6207a', '#ffffff', '#ffe04a'], ['#5a1fa0', '#ffffff', '#6ae0ff'], ['#ffe04a', '#d8201c', '#1b4fa0']], ['GAME', 'パチンコ', 'スロット']],
  liquor: [[['#5a1a2a', '#ffffff', '#e8c15a'], ['#ffffff', '#1c1a19', '#d8201c']], ['酒', 'ワイン']],
  massage: [[['#1a7a6a', '#ffffff', '#ffe04a'], ['#ffe9c2', '#6a3a1c', '#d8201c']], ['マッサージ', '整体', '60分']],
  parking: [[['#ffd91e', '#1c1a19', '#1b4fa0'], ['#1b4fa0', '#ffffff', '#ffd91e']], ['空', '100円/20分']],
  office: [[['#ffffff', '#23304a', '#23304a'], ['#23304a', '#ffffff', '#ffffff'], ['#dcdcd6', '#2a2a2a', '#2a2a2a']], ['', '']],
};
const ALIAS = { bakery: 'cafe', sweets: 'beauty', optician: 'dentist', mobile: 'electronics', gym: 'juku', variety: 'generic', florist: 'hair', police: 'office', fire: 'fastfood', school: 'office', public: 'office', museum: 'clothes', theatre: 'game', station: 'bank', greengrocer: 'supermarket', butcher: 'ramen', fish: 'sushi', kindergarten: 'juku', care: 'clinic', embassy: 'office', rental: 'bank', department: 'clothes', car: 'fuel', bicycle: 'estate' };
export const FILL = ['居酒屋', '歯科', '学習塾', '不動産', '整体院', '珈琲館', '麻雀', '英会話', '質屋', 'カラオケ', '美容室', '税理士事務所', '司法書士', '薬局', '焼鳥', 'ネイル', '占い', '碁会所', '中国料理', '寿司', 'テナント募集', '貸事務所', '診療所', '旅行社', '印刷', 'スナック', '喫茶', '時計修理', '着付教室', '囲碁', '鍼灸院', '法律事務所', '保険', '写真館', 'BAR', 'CLUB', 'DINING', 'HAIR', 'OFFICE'];
export class Atlas {
  constructor() { this.W = 2048; this.H = 2048; this.c = null; this.x = this.y = this.row = 0; this.max = 0; this.map = new Map(); }
  alloc(w, h) { if (!this.c) { this.c = new OffscreenCanvas(this.W, this.H).getContext('2d', { willReadFrequently: true }); this.c.textAlign = 'center'; this.c.textBaseline = 'middle'; } if (this.x + w > this.W) { this.x = 0; this.y += this.row; this.row = 0; } if (this.y + h > this.H) return null; const r = [this.x, this.y]; this.x += w; this.row = Math.max(this.row, h); this.max = Math.max(this.max, this.y + h); return r; }
  // returns [u0, v0, u1, v1] or null when the atlas is full
  make(key, wm, hm, ppm, draw) { const k = key + '|' + wm.toFixed(1) + '|' + hm.toFixed(1); if (this.map.has(k)) return this.map.get(k); const w = Math.max(16, Math.min(512, Math.round(wm * ppm / 4) * 4)), h = Math.max(16, Math.min(512, Math.round(hm * ppm / 4) * 4)), p = this.alloc(w + 2, h + 2); if (!p) { this.map.set(k, null); return null; } const c = this.c; c.save(); c.beginPath(); c.rect(p[0], p[1], w + 2, h + 2); c.clip(); c.translate(p[0] + 1, p[1] + 1); draw(c, w, h); c.restore(); const r = [(p[0] + 1.5) / this.W, (p[1] + 1.5) / this.H, (p[0] + w + .5) / this.W, (p[1] + h + .5) / this.H]; this.map.set(k, r); return r; }
  // picture shown on a street-facing LED wall: an invented advert, or the name of a shop in the building
  screen(seed, wm, hm, name) { return this.make('led' + seed, wm, hm, 18, (c, w, h) => { const r = rng(seed + 77), H = r() * 360 | 0, G = c.createLinearGradient(0, 0, w, h); G.addColorStop(0, `hsl(${H} 85% 62%)`); G.addColorStop(.5, `hsl(${(H + 40) % 360} 90% 48%)`); G.addColorStop(1, `hsl(${(H + 190) % 360} 80% 34%)`); c.fillStyle = G; c.fillRect(0, 0, w, h); const t = r() * 3 | 0; if (t === 0) { for (let i = 0; i < 9; i++) { c.fillStyle = `hsla(${(H + i * 24) % 360} 90% 70% / .45)`; c.beginPath(); c.arc(r() * w, r() * h, h * (.1 + r() * .32), 0, 7); c.fill(); } } else if (t === 1) { c.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(w * .7, h); c.lineTo(w * (i / 6 - .1), 0); c.lineTo(w * (i / 6), 0); c.fill(); } } else { c.fillStyle = '#20222c'; c.beginPath(); c.ellipse(w * .74, h * .4, h * .2, h * .24, 0, 0, 7); c.fill(); c.fillStyle = '#f0c8a8'; c.beginPath(); c.ellipse(w * .74, h * .44, h * .15, h * .19, 0, 0, 7); c.fill(); c.fillStyle = '#f7f7f7'; c.beginPath(); c.ellipse(w * .74, h * 1.04, h * .36, h * .4, 0, 0, 7); c.fill(); } fit(c, name || ['新発売', '夏フェス', '冷やしてどうぞ', '本日公開', 'NEW SINGLE'][r() * 5 | 0], w * (t === 2 ? .3 : .5), h * .42, w * (t === 2 ? .52 : .84), h * .34, '#fff'); fit(c, ['好評発売中', '全国ロードショー', '期間限定', 'NOW ON SALE'][r() * 4 | 0], w * (t === 2 ? .3 : .5), h * .74, w * .46, h * .15, '#fff'); c.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1); }); }
  sign(name, kind, wm, hm, seed, o = {}) { const K = KIND[kind] || 'generic', S = P[K] || P[ALIAS[K]] || P.generic; return this.make(name + kind + (o.f || '') + (o.v ? 'v' : ''), wm, hm, o.ppm || 48, (c, w, h) => paint(c, w, h, name, S, rng(seed), o)); }
  finish() { if (!this.c) return null; let h = 64; while (h < this.max) h *= 2; h = Math.min(h, this.H); const d = this.c.getImageData(0, 0, this.W, h).data, n = this.W * h, o = new Uint16Array(n); for (let i = 0; i < n; i++) o[i] = d[i * 4] >> 3 << 11 | d[i * 4 + 1] >> 2 << 5 | d[i * 4 + 2] >> 3; return { w: this.W, h, d: o, k: this.H / h }; }
}
const font = (c, px) => { c.font = `900 ${px}px ${FONT}`; };
export function fit(c, t, x, y, w, h, col) { if (!t) return; let s = h; font(c, s); const m = c.measureText(t).width; const k = Math.min(1, w / m); c.fillStyle = col; if (k < .55) { s = h * Math.max(.45, k / .7); font(c, s); } c.save(); c.translate(x, y); c.scale(Math.min(1, w / c.measureText(t).width), 1); c.fillText(t, 0, s * .04); c.restore(); }
export function vert(c, t, x, y, w, h, col) { // tategaki; Latin words are set sideways
  t = t.replace(/\s+/g, ' ').slice(0, 14); c.fillStyle = col; if (/^[\x00-\x7f]+$/.test(t)) { c.save(); c.translate(x, y); c.rotate(Math.PI / 2); fit(c, t, 0, 0, h * .96, w * .86, col); c.restore(); return; }
  const a = [...t], s = Math.min(w * .92, h / a.length), top = y - s * a.length / 2 + s / 2, k = Math.min(1.5, h / a.length / s); font(c, s); a.forEach((ch, i) => { const Y = y + (i - (a.length - 1) / 2) * s * k; if (/[ー～〜\-－()（）]/.test(ch)) { c.save(); c.translate(x, Y); c.rotate(Math.PI / 2); c.scale(1, -1); c.fillText(ch, 0, 0); c.restore(); } else c.fillText(ch, x, Y); });
}
function paint(c, w, h, name, S, r, o) {
  const [bg, fg, ac] = S[0][r() * S[0].length | 0], sub = S[1][r() * S[1].length | 0], q = r(); c.fillStyle = bg; c.fillRect(0, 0, w, h); if (o.v) {
    const top = o.f ? Math.min(w * .7, h * .16) : 0; if (q < .5) { c.fillStyle = ac; c.fillRect(0, 0, w, h * .025 + 2); c.fillRect(0, h - h * .025 - 2, w, h * .025 + 2); } if (o.f) { c.fillStyle = ac; c.fillRect(0, 0, w, top); fit(c, o.f, w / 2, top / 2, w * .9, top * .8, bg); } vert(c, name, w / 2, (h + top) / 2, w * .84, (h - top) * .92, fg); return; }
  const long = w > h * 3.4; if (q < .4) { c.fillStyle = ac; c.fillRect(0, h * .84, w, h * .16); } else if (q < .6 && long) { c.fillStyle = ac; c.fillRect(0, 0, h * .9, h); } if (q >= .6) { c.strokeStyle = ac; c.lineWidth = Math.max(1, h * .05); c.strokeRect(h * .05, h * .05, w - h * .1, h * .9); }
  const dx = q >= .4 && q < .6 && long ? h * .9 : 0; if (dx) fit(c, (o.f || sub || name[0] || '').slice(0, 3), h * .45, h * .5, h * .8, h * .5, bg); const two = !dx && h > 40 && sub && r() < .55; fit(c, name, dx + (w - dx) / 2, h * (two ? .38 : q < .4 ? .44 : .52), (w - dx) * .92, h * (two ? .5 : .62), fg); if (two) fit(c, (o.f ? o.f + ' ' : '') + sub, w / 2, h * .75, w * .8, h * .17, q < .4 ? bg : ac);
}
