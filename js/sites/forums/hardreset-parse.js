// Threads are written as plain text. A line '@nick 11-17 21:04' starts a post (add a year to change it: '2002-02-11 09:14').
// '+14' is fourteen minutes after the post above, '+3h' three hours, '+2d' two days. '!' at the end of the line = no signature.
const z = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`;
export function thread(id, f, title, views, src, x = {}) {
  const posts = []; let d = new Date(2004, 10, 1), yr = 2004;
  for (const line of src.replace(/^\n+/, '').split('\n')) {
    const m = line.match(/^@(\S+) (?:(?:(\d{4})-)?(\d\d)-(\d\d) (\d\d):(\d\d)|\+(\d+)([hd]?))(?: (!))?(?: edit)?\s*$/);
    if (!m) { if (posts.length) posts[posts.length - 1].t += line + '\n'; continue; }
    if (m[3]) { if (m[2]) yr = +m[2]; d = new Date(yr, m[3] - 1, +m[4], +m[5], +m[6]); } else d = new Date(d.getTime() + m[7] * (m[8] === 'h' ? 36e5 : m[8] === 'd' ? 864e5 : 6e4));
    const p = { by: m[1], at: iso(d), t: '' }; if (m[9]) p.sig = 0; if (/ edit\s*$/.test(line)) p.edited = iso(new Date(d.getTime() + 54e4)); posts.push(p);
  }
  posts.forEach(p => { p.t = p.t.trim(); });
  return { id, f, title, views, by: posts[0].by, posts, ...x };
}
