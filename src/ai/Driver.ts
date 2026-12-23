import type { VehicleSim } from '../vehicle/VehicleSim';
import { clamp, saturate, wrapAngle } from '../core/math';

/** Steer toward a point ahead. Returns the bearing error. */
export function steerTo(v: VehicleSim, x: number, z: number, gain = 1) { const h = Math.atan2(x - v.pos.x, z - v.pos.z), e = wrapAngle(h - Math.atan2(v.fwd.x, v.fwd.z)), d = Math.max(3, Math.hypot(x - v.pos.x, z - v.pos.z)), wb = v.spec.dims.WB, want = Math.atan((2 * wb * Math.sin(clamp(e, -1.5, 1.5))) / d) * gain; v.ctrl.steer = clamp(want / v.maxSteer(), -1, 1); return e; }
/** Track a target speed (m/s). Negative = reverse. */
export function driveSpeed(v: VehicleSim, want: number, hard = 1, dt = 1 / 30) { const c = v.ctrl, cur = v.speed; void dt; c.handbrake = 0; if (want < -0.1) { c.reverse = true; const e = want - cur; c.throttle = clamp(-e * 0.5, 0, 0.7); c.brake = cur > 1 ? 0.7 : 0; return; } c.reverse = false; if (cur < -0.8) { c.throttle = 0; c.brake = 0.8; return; } const e = want - cur; if (want < 0.3 && cur < 1.5) { c.throttle = 0; c.brake = 0.45; return; } if (e > -0.4) { c.throttle = clamp(0.12 + e * 0.22 + cur * 0.007, 0, 1) * hard; c.brake = 0; } else { c.throttle = 0; c.brake = saturate(-e * 0.16) * Math.min(1, hard); } }
/** Highest speed for a bend, given curvature. */
export const bendSpeed = (r: number, mu = 0.75) => Math.sqrt(Math.max(9, mu * 9.81 * r));
