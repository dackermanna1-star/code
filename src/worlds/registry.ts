/** Lazy world registry: each destination is its own code chunk and its own set of assets. */
import type { WorldModule } from '../core/Stage.ts';
const mods = import.meta.glob<{ default: WorldModule }>('./*/index.ts');
export const ORDER = ['carboniferous', 'hellcreek', 'catalhoyuk', 'amarna', 'athens', 'pompeii', 'york'] as const;
export const available = () => ORDER.filter(id => mods[`./${id}/index.ts`]);
export async function loadWorld(id: string): Promise<WorldModule> { const m = mods[`./${id}/index.ts`]; if (!m) throw new Error('No world: ' + id); return (await m()).default; }
