import { garage } from './garage.js';
import a from './a.js';
import b from './b.js';
import c from './c.js';
import d from './d.js';
import e from './e.js';
import f from './f.js';
const list = [garage, ...a, ...b, ...c, ...d, ...e, ...f];
export const WORLDS = []; for (const w of list) WORLDS[w.id] = w;
