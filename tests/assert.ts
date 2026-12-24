export const results: { name: string; ok: boolean; got: unknown }[] = [];
export const ok = (name: string, c: boolean, got: unknown = '') => { results.push({ name, ok: c, got }); console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  (${typeof got === 'number' ? got.toFixed(4) : got})` : ''}`); };
export const near = (name: string, a: number, b: number, e: number) => ok(name, Math.abs(a - b) <= e, a);
