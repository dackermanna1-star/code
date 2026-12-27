package main

import "math"

// Gauss-Kruger (Kawase 2011) forward projection for JGD2011 / Japan Plane
// Rectangular CS IX (EPSG:6677): origin 36N 139d50'E, scale 0.9999, metres.
type tm struct {
	lam0, k0, A, s0 float64
	al              [6]float64
	n               float64
}

func newTM() *tm {
	const a, f = 6378137.0, 1 / 298.257222101
	n := f / (2 - f)
	n2, n3, n4 := n*n, n*n*n, n*n*n*n
	t := &tm{lam0: (139 + 50.0/60) * math.Pi / 180, k0: 0.9999, n: n}
	t.A = a / (1 + n) * (1 + n2/4 + n4/64)
	t.al[1] = n/2 - 2*n2/3 + 5*n3/16 + 41*n4/180
	t.al[2] = 13*n2/48 - 3*n3/5 + 557*n4/1440
	t.al[3] = 61*n3/240 - 103*n4/140
	t.al[4] = 49561 * n4 / 161280
	_, y := t.raw(36*math.Pi/180, 0)
	t.s0 = y
	return t
}

func (t *tm) raw(phi, dl float64) (e, n float64) {
	c := 2 * math.Sqrt(t.n) / (1 + t.n)
	s := math.Sin(phi)
	tt := math.Sinh(math.Atanh(s) - c*math.Atanh(c*s))
	xi := math.Atan2(tt, math.Cos(dl))
	eta := math.Atanh(math.Sin(dl) / math.Sqrt(1+tt*tt))
	x, y := xi, eta
	for j := 1; j <= 4; j++ {
		jj := 2 * float64(j)
		x += t.al[j] * math.Sin(jj*xi) * math.Cosh(jj*eta)
		y += t.al[j] * math.Cos(jj*xi) * math.Sinh(jj*eta)
	}
	return y * t.A * t.k0, x * t.A * t.k0
}

// fwd returns easting, northing in metres.
func (t *tm) fwd(lat, lon float64) (float64, float64) {
	e, n := t.raw(lat*math.Pi/180, lon*math.Pi/180-t.lam0)
	return e, n - t.s0
}
