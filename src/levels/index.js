import { outfall } from './c01_outfall.js';
import { street } from './c02_street.js';
import { tenement } from './c03_tenement.js';
import { count } from './c04_count.js';
import { tunnel } from './c05_tunnel.js';
import { sluice } from './c06_sluice.js';
import { works } from './c07_works.js';
import { ward } from './c08_ward.js';
import { gallery } from './c09_gallery.js';
import { stage } from './c10_stage.js';
// [builder, x origin, y origin]
export const CH = [[outfall, 0, 0], [street, 130, 3], [tenement, 228, 12.3], [count, 292, 3], [tunnel, 404, -1.6], [sluice, 611, -11], [works, 757, -6], [ward, 871, -6], [gallery, 972, 8], [stage, 1046, 8]];
export async function buildWorld(g, prog = async () => { }) { for (let i = 0; i < CH.length; i++) { const [f, x, y] = CH[i]; f(g, x, y); await prog((i + 1) / CH.length); } g.finishWorld && g.finishWorld(); }
