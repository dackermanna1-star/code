import { outfall } from './c01_outfall.js';
import { street } from './c02_street.js';
import { tenement } from './c03_tenement.js';
// [builder, x origin, y origin]
export const CH = [[outfall, 0, 0], [street, 130, 3], [tenement, 228, 12.3]];
export async function buildWorld(g, prog = async () => { }) { for (let i = 0; i < CH.length; i++) { const [f, x, y] = CH[i]; f(g, x, y); await prog((i + 1) / CH.length); } g.finishWorld && g.finishWorld(); }
