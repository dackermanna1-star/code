// Vehicles: cars on the smooth bodies of carbody.js, and trucks, buses and emergency vehicles; lamps that answer to the driver, turning wheels.
// +x is forward, z = 0 is the road. Flag high byte: 8 headlamp 9 tail/brake 10 left blinker 11 right blinker 12 reversing 13 beacon A 14 beacon B 20 front wheel 21 rear wheel
import { L } from './layers.js';
import { mul } from './qb.js';
import { car, carFar, onSide, BODY } from './carbody.js';
import { truck, garbage, ambulance, fire, bus, beacons } from './heavy.js';
export { BODY };
const W = [255, 255, 255], BLK = [22, 23, 25], DK = [42, 44, 47], CHR = [196, 198, 200], RED = [214, 26, 22], AMB = [255, 150, 30], WHT = [255, 250, 236];
const F = k => k << 8, lerp = (a, b, t) => a + (b - a) * t;
function pickup(q, lo) { const S = BODY.pickup; car(q, S, lo); const z = 1.345, C = [28, 29, 31]; q.quad(-2.82, -.84, z, -1.0, -.84, z, -1.0, .84, z, -2.82, .84, z, L.rubber, C); if (!lo) { for (const y of [.80, -.92]) q.box(0, 0, 1, 0, 0, 1, -2.86, -.98, y, y + .12, z - .06, z + .035, L.carside, W, 63); q.box(0, 0, 1, 0, 0, 1, -2.90, -2.80, -.90, .90, z - .06, z + .03, L.carside, W, 63); q.box(0, 0, 1, 0, 0, 1, -1.0, -.93, -.88, .88, z - .06, z + .03, L.carside, W, 63); } }
const bx = (q, x0, x1, y0, y1, z0, z1, lay, c, f = 47, s = 1) => q.box(0, 0, 1, 0, 0, 1, x0, x1, y0, y1, z0, z1, lay, c, f, s);
function police(q, lo) { car(q, BODY.suv, lo); onSide(q, BODY.suv, -2.1, 1.05, .76, .88, L.plain, [40, 92, 186]); beacons(q, -.3, 1.86, .62); if (!lo) bx(q, 2.46, 2.56, -.5, .5, .4, 1.0, L.plain, BLK, 63); }
function taxi(q, lo) { car(q, BODY.cross, lo); bx(q, -.75, -.35, -.38, .38, 1.73, 1.90, L.litstrip, [240, 236, 214], 47); if (!lo) { onSide(q, BODY.cross, -.15, .62, .74, .92, L.plain, BLK, .014, 3); onSide(q, BODY.cross, -.02, .50, .78, .88, L.plain, [246, 190, 40], .022, 3); } }
const two = f => [q => f(q, 0), q => f(q, 1)], bd = k => [...two((q, lo) => car(q, BODY[k], lo)), q => carFar(q, BODY[k])];
export const CARS = { suv: bd('suv'), sedan: bd('sedan'), hatch: bd('hatch'), bigsuv: bd('bigsuv'), minivan: bd('minivan'), van: bd('van'), cross: bd('cross'), old: bd('old'), cargo: bd('cargo'), pickup: two(pickup), taxi: two(taxi), police: two(police), truck: two((q, lo) => truck(q, lo, 0)), truck2: two((q, lo) => truck(q, lo, 1)), garbage: two(garbage), ambulance: two(ambulance), fire: two(fire), bus: two(bus) };
// [length, width, front axle, rear axle, wheel radius, mass kg, height]
const bdim = k => { const b = BODY[k]; return [b.L, b.W, b.xf, b.xr, b.r, 1500, b.H]; };
export const DIM = { suv: bdim('suv'), sedan: bdim('sedan'), hatch: bdim('hatch'), bigsuv: bdim('bigsuv'), minivan: bdim('minivan'), van: bdim('van'), pickup: bdim('pickup'), cross: bdim('cross'), old: bdim('old'), cargo: bdim('cargo'), taxi: bdim('cross'), police: bdim('suv'), truck: [7.6, 2.4, 2.75, -2.35, .45, 6000, 3.5], truck2: [7.6, 2.4, 2.75, -2.35, .45, 6000, 3.5], garbage: [9.1, 2.5, 3.7, -2.2, .52, 14000, 3.4], ambulance: [6.3, 2.3, 2.15, -1.9, .38, 5000, 2.9], fire: [10.1, 2.5, 3.55, -2.7, .54, 16000, 3.1], bus: [12.2, 2.6, 3.35, -2.55, .48, 12500, 3.2] };
DIM.bigsuv[5] = 2300; DIM.van[5] = 2400; DIM.pickup[5] = 2200; DIM.suv[5] = 1800; DIM.taxi[5] = 1700; DIM.cross[5] = 1600; DIM.cargo[5] = 1700; DIM.police[5] = 2100;
