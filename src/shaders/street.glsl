// Direction of the street (increasing house numbers) at a point of the ground plan.
vec2 streetT(vec2 p) { if (p.x <= 40.0) return vec2(1.0, 0.0); float a = min(atan(p.x - 40.0, p.y + 130.0), 0.846154); return vec2(cos(a), -sin(a)); }
