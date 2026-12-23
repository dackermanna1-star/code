// The inner shape of the car the visitor sits in: four quadratic surfaces fitted to its glass. See drive/shell.js
uniform vec4 uQ[8]; uniform vec4 uQB; // height of the belt line, of the windshield's foot, of the back light's foot, 1 = in use
float qd(int i, vec2 p) { vec4 a = uQ[i * 2], b = uQ[i * 2 + 1]; p -= a.xy; return a.z + a.w * p.x + b.x * p.y + b.y * p.x * p.x + b.z * p.y * p.y + b.w * p.x * p.y; }
float cabinDepth(vec3 p) { // metres inside the shell, negative outside
  float sx = qd(0, vec2(max(p.y, uQB.x), p.z)) - abs(p.x), wz = qd(1, vec2(p.x, max(p.y, uQB.y))) - p.z, rz = p.z - qd(2, vec2(p.x, max(p.y, uQB.z))), yt = qd(3, vec2(p.x, p.z)) - p.y; return min(min(sx, yt), min(wz, rz));
}
bool ownInside(vec3 p) { // belongs to the simple interior that came with the model: hidden behind the lining
  float sx = qd(0, vec2(max(p.y, uQB.x), p.z)) - abs(p.x), wz = qd(1, vec2(p.x, max(p.y, uQB.y))) - p.z, rz = p.z - qd(2, vec2(p.x, max(p.y, uQB.z))), yt = qd(3, vec2(p.x, p.z)) - p.y, e = min(sx, min(wz, rz)); return p.y > 0.20 && e > 0.010 && yt > -0.030;
}
