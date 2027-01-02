// The in-world calendar. The first boot is always Friday, November 19, 2004; the time of day is the
// visitor's real one, and every real day that passes moves the 2004 calendar on by one.
import { store } from './store.js';
const DAY = 864e5;
const mid = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
if (store.get('clock.first') == null) store.set('clock.first', mid(new Date()));
export const daysElapsed = () => Math.max(0, Math.round((mid(new Date()) - store.get('clock.first')) / DAY));
export function now(offsetMs = 0) {
  const r = new Date(Date.now() + offsetMs);
  const days = Math.round((mid(r) - store.get('clock.first')) / DAY);
  return new Date(2004, 10, 19 + days, r.getHours(), r.getMinutes(), r.getSeconds());
}
const D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const z = n => String(n).padStart(2, '0');
/** PHP date()-style formatting (this is 2004, after all). */
export function fmt(d, f = 'M d, Y g:i a') {
  if (!(d instanceof Date)) d = new Date(d);
  const h = d.getHours(), h12 = h % 12 || 12;
  const t = { D: D[d.getDay()].slice(0, 3), l: D[d.getDay()], M: M[d.getMonth()].slice(0, 3), F: M[d.getMonth()], d: z(d.getDate()), j: d.getDate(), m: z(d.getMonth() + 1), n: d.getMonth() + 1, Y: d.getFullYear(), y: z(d.getFullYear() % 100), g: h12, h: z(h12), G: h, H: z(h), i: z(d.getMinutes()), s: z(d.getSeconds()), a: h < 12 ? 'am' : 'pm', A: h < 12 ? 'AM' : 'PM', S: [, 'st', 'nd', 'rd'][d.getDate() % 100 > 10 && d.getDate() % 100 < 14 ? 0 : d.getDate() % 10] || 'th' };
  return f.replace(/\\(.)|([a-zA-Z])/g, (_, e, c) => e ?? (c in t ? t[c] : c));
}
