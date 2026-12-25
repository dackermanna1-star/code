// On-screen stick and buttons for phones and tablets.
import { type Input } from '../game/input.ts';
export function buildTouch(root: HTMLElement, input: Input) {
  root.innerHTML = '<div class="stick" aria-label="Move"><i></i></div><div class="pads"></div>'; const st = root.querySelector('.stick') as HTMLElement, nub = st.firstChild as HTMLElement, pads = root.querySelector('.pads')!; let id = -1, lastX = 0, lastT = 0;
  const mv = (e: PointerEvent) => { const r = st.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } input.touch.x = x; input.touch.y = y; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; }, end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; input.touch.x = input.touch.y = 0; nub.style.transform = ''; };
  st.addEventListener('pointerdown', e => { id = e.pointerId; try { st.setPointerCapture(id); } catch { /* already gone */ } mv(e); const d = Math.sign(input.touch.x), t = performance.now(); if (Math.abs(input.touch.x) > .4 && d === lastX && t - lastT < 280) input.push(0, 'dodge'); lastX = d; lastT = t; input.anyKey?.(); }); st.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
  return (easy: boolean) => {
    pads.textContent = ''; pads.classList.toggle('easy', easy); const set: [string, string, number][] = easy ? [['grab', 'Grab', 1], ['lp', 'Punch', 1], ['lk', 'Kick', 1], ['dodge', 'Dodge', 1], ['block', 'Block', 2]] : [['grab', 'Grab', 1], ['lp', 'Lead punch', 1], ['rp', 'Rear punch', 1], ['dodge', 'Dodge', 1], ['lk', 'Lead kick', 1], ['rk', 'Rear kick', 1], ['block', 'Block', 3]];
    for (const [a, n, w] of set) {
      const b = document.createElement('button'), key = a as 'lp'; b.type = 'button'; b.textContent = n; if (w > 1) b.style.gridColumn = `span ${w}`;
      const up = () => { b.classList.remove('on'); if (a === 'block') input.touch.block = false; if (input.touch.hold === key) input.touch.hold = ''; };
      b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* already gone */ } b.classList.add('on'); if (a === 'block') input.touch.block = true; else { input.push(0, key); if (a === 'lp' || a === 'lk') input.touch.hold = key; } input.anyKey?.(); }); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); pads.append(b);
    }
  };
}
