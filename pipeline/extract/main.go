// Streaming CityGML extractor for Project PLATEAU.
//
// Reads "type code url" lines on stdin, streams each gzip-encoded GML over
// HTTP, projects it to EPSG:6677 and writes one compact little-endian record
// file per GML. The XML itself is never stored: mainland Tokyo is ~75 GB of it.
package main

import (
	"bufio"
	"bytes"
	"encoding/binary"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

var proj = newTM()

type ring []float64 // e,n,z triples

type out struct{ bytes.Buffer }

func (o *out) u8(v int)      { o.WriteByte(byte(v)) }
func (o *out) u16(v int)     { var b [2]byte; binary.LittleEndian.PutUint16(b[:], uint16(v)); o.Write(b[:]) }
func (o *out) i32(v int)     { var b [4]byte; binary.LittleEndian.PutUint32(b[:], uint32(int32(v))); o.Write(b[:]) }
func (o *out) f32(v float64) { var b [4]byte; binary.LittleEndian.PutUint32(b[:], math.Float32bits(float32(v))); o.Write(b[:]) }
func (o *out) str(s string) {
	if len(s) > 255 {
		s = s[:255]
	}
	o.u8(len(s))
	o.WriteString(s)
}
func mm(v float64) int { return int(math.Round(v * 1000)) }
func (o *out) ring(r ring) { // u16 count, i32 mm e,n,z
	o.u16(len(r) / 3)
	for _, v := range r {
		o.i32(mm(v))
	}
}

func parsePos(b []byte) ring {
	r := make(ring, 0, 24)
	i, k := 0, 0
	var c [3]float64
	for i < len(b) {
		for i < len(b) && b[i] <= ' ' {
			i++
		}
		j := i
		for j < len(b) && b[j] > ' ' {
			j++
		}
		if j > i {
			v, _ := strconv.ParseFloat(string(b[i:j]), 64)
			c[k] = v
			k++
			if k == 3 {
				e, n := proj.fwd(c[0], c[1])
				r = append(r, e, n, c[2])
				k = 0
			}
		}
		i = j
	}
	// drop closing point
	if n := len(r); n >= 12 && r[0] == r[n-3] && r[1] == r[n-2] {
		r = r[:n-3]
	}
	return r
}

type poly struct {
	rings []ring
	kind  byte // building: R roof, W wall, G ground, I installation, O other
	fn    int
	lod   int
}

type scanner struct {
	r   *bufio.Reader
	buf []byte
}

// next returns (tag, isEnd, selfClose, attrs, textBefore)
func (s *scanner) next() (tag []byte, end, self bool, attrs, text []byte, err error) {
	s.buf = s.buf[:0]
	for {
		c, e := s.r.ReadSlice('<')
		s.buf = append(s.buf, c...)
		if e == nil {
			break
		}
		if e != bufio.ErrBufferFull {
			return nil, false, false, nil, nil, e
		}
	}
	tl := len(s.buf) - 1
	for {
		c, e := s.r.ReadSlice('>')
		s.buf = append(s.buf, c...)
		if e == nil {
			break
		}
		if e != bufio.ErrBufferFull {
			return nil, false, false, nil, nil, e
		}
	}
	text = s.buf[:tl]
	t := s.buf[tl+1 : len(s.buf)-1]
	if len(t) > 0 && t[0] == '/' {
		return t[1:], true, false, nil, text, nil
	}
	if len(t) > 0 && t[len(t)-1] == '/' {
		self = true
		t = t[:len(t)-1]
	}
	if i := bytes.IndexByte(t, ' '); i >= 0 {
		return t[:i], false, self, t[i:], text, nil
	}
	return t, false, self, nil, text, nil
}

type feature struct {
	name, addr                                  string
	class, usage, detail, storeys, fire, fn, yr int
	mh, z0, z1                                  float64
	foot                                        []poly
	polys                                       []poly
}

func atoi(b []byte) int { v, _ := strconv.Atoi(strings.TrimSpace(string(b))); return v }

func process(typ string, rd io.Reader, o *out) (count int, err error) {
	s := &scanner{r: bufio.NewReaderSize(rd, 1<<18)}
	var f *feature
	var cur *poly
	lod, kind, afn, depthInst := 0, byte('O'), 0, 0
	inFoot := false
	lod3 := false
	root := map[string]string{"bldg": "bldg:Building", "tran": "tran:Road", "frn": "frn:CityFurniture", "brid": "brid:Bridge"}[typ]
	for {
		tag, end, self, _, text, e := s.next()
		if e == io.EOF {
			return count, nil
		}
		if e != nil {
			return count, e
		}
		if self {
			continue
		}
		t := string(tag)
		isRoot := t == root || (typ == "veg" && (t == "veg:SolitaryVegetationObject" || t == "veg:PlantCover"))
		if typ == "tran" && (t == "tran:Square" || t == "tran:Track") {
			isRoot = true
		}
		if !end {
			if isRoot {
				f = &feature{mh: -1, storeys: -1, z0: 1e9, z1: -1e9}
				lod, kind, afn, inFoot, lod3 = 0, 'O', 0, false, false
				continue
			}
			if f == nil {
				continue
			}
			switch {
			case strings.HasPrefix(t, "bldg:lod0"):
				inFoot = true
				lod = 0
			case strings.Contains(t, ":lod1"):
				lod = 1
			case strings.Contains(t, ":lod2"):
				lod = 2
			case strings.Contains(t, ":lod3"):
				lod = 3
				lod3 = true
			case t == "bldg:RoofSurface" || t == "brid:RoofSurface" || t == "brid:OuterFloorSurface":
				kind = 'R'
			case t == "bldg:WallSurface" || t == "brid:WallSurface":
				kind = 'W'
			case t == "bldg:GroundSurface" || t == "brid:GroundSurface":
				kind = 'G'
			case t == "bldg:BuildingInstallation" || t == "brid:BridgeConstructionElement" || t == "brid:BridgeInstallation":
				kind = 'I'
				depthInst++
			case t == "tran:TrafficArea" || t == "tran:AuxiliaryTrafficArea":
				afn = 0
				kind = 'T'
				if t[5] == 'A' {
					kind = 'A'
				}
			case t == "gml:Polygon" || t == "gml:Triangle":
				cur = &poly{kind: kind, lod: lod, fn: afn}
			}
			continue
		}
		if f == nil {
			continue
		}
		if isRoot {
			writeFeature(typ, f, o, lod3)
			f = nil
			count++
			continue
		}
		switch t {
		case "gml:posList":
			if cur != nil {
				cur.rings = append(cur.rings, parsePos(text))
			}
		case "gml:Polygon", "gml:Triangle":
			if cur != nil && len(cur.rings) > 0 {
				if inFoot {
					f.foot = append(f.foot, *cur)
				} else if lod == 1 && typ == "bldg" {
					for _, r := range cur.rings {
						for i := 2; i < len(r); i += 3 {
							f.z0 = math.Min(f.z0, r[i])
							f.z1 = math.Max(f.z1, r[i])
						}
					}
				} else {
					f.polys = append(f.polys, *cur)
				}
			}
			cur = nil
		case "bldg:lod0RoofEdge", "bldg:lod0FootPrint":
			inFoot = false
		case "bldg:RoofSurface", "bldg:WallSurface", "bldg:GroundSurface", "bldg:OuterCeilingSurface", "bldg:OuterFloorSurface", "bldg:ClosureSurface", "bldg:BuildingInstallation",
			"brid:RoofSurface", "brid:WallSurface", "brid:GroundSurface", "brid:OuterFloorSurface", "brid:OuterCeilingSurface", "brid:BridgeConstructionElement", "brid:BridgeInstallation":
			kind = 'O'
		case "tran:TrafficArea", "tran:AuxiliaryTrafficArea":
			kind, afn = 'O', 0
		case "tran:function":
			if kind == 'T' || kind == 'A' {
				afn = atoi(text)
			} else {
				f.fn = atoi(text)
			}
		case "bldg:class", "frn:class":
			f.class = atoi(text)
		case "bldg:usage":
			f.usage = atoi(text)
		case "uro:detailedUsage":
			f.detail = atoi(text)
		case "bldg:measuredHeight":
			f.mh, _ = strconv.ParseFloat(strings.TrimSpace(string(text)), 64)
		case "bldg:storeysAboveGround":
			f.storeys = atoi(text)
		case "bldg:yearOfConstruction":
			f.yr = atoi(text)
		case "uro:fireproofStructureType":
			f.fire = atoi(text)
		case "frn:function", "brid:function":
			f.fn = atoi(text)
		case "gml:name":
			if f.name == "" {
				f.name = strings.TrimSpace(string(text))
			}
		case "xAL:LocalityName":
			f.addr = strings.TrimSpace(string(text))
		}
	}
}

// writeFeature record layouts are mirrored in pipeline/records.py
func writeFeature(typ string, f *feature, o *out, lod3 bool) {
	switch typ {
	case "bldg":
		if len(f.foot) == 0 || len(f.foot[0].rings[0]) < 9 {
			return
		}
		o.f32(f.mh)
		if f.z1 < f.z0 {
			f.z0, f.z1 = 0, 0
		}
		o.f32(f.z0)
		o.f32(f.z1)
		o.u16(f.class)
		o.u16(f.usage)
		o.u16(f.detail)
		o.u16(f.fire)
		o.u16(f.storeys & 0xffff)
		o.u16(f.yr)
		o.str(f.name)
		o.str(f.addr)
		o.u8(len(f.foot[0].rings))
		for _, r := range f.foot[0].rings {
			o.ring(r)
		}
		n := 0
		for _, p := range f.polys {
			if p.lod >= 2 {
				n++
			}
		}
		o.i32(n)
		for _, p := range f.polys {
			if p.lod >= 2 {
				o.u8(int(p.kind))
				o.u8(len(p.rings))
				for _, r := range p.rings {
					o.ring(r)
				}
			}
		}
	case "tran", "brid":
		o.u16(f.fn)
		o.str(f.name)
		o.i32(len(f.polys))
		for _, p := range f.polys {
			o.u8(p.lod)
			o.u8(int(p.kind))
			o.u16(p.fn)
			o.u8(len(p.rings))
			for _, r := range p.rings {
				o.ring(r)
			}
		}
	case "frn", "veg":
		// Reduce LOD geometry to a surveyed placement: base, principal axis, size.
		best := 0
		for _, p := range f.polys {
			if p.lod > best {
				best = p.lod
			}
		}
		var e, n, w float64
		z0, z1 := 1e9, -1e9
		pts := ring{}
		for _, p := range f.polys {
			if p.lod != best {
				continue
			}
			for _, r := range p.rings {
				pts = append(pts, r...)
			}
		}
		if len(pts) == 0 {
			return
		}
		for i := 0; i < len(pts); i += 3 {
			e += pts[i]
			n += pts[i+1]
			w++
			z0 = math.Min(z0, pts[i+2])
			z1 = math.Max(z1, pts[i+2])
		}
		e /= w
		n /= w
		var xx, xy, yy, be, bn, bw float64
		for i := 0; i < len(pts); i += 3 {
			dx, dy := pts[i]-e, pts[i+1]-n
			xx += dx * dx
			xy += dx * dy
			yy += dy * dy
			if pts[i+2] < z0+0.4 {
				be += pts[i]
				bn += pts[i+1]
				bw++
			}
		}
		yaw := 0.5 * math.Atan2(2*xy, xx-yy)
		c, sn := math.Cos(yaw), math.Sin(yaw)
		u0, u1, v0, v1 := 1e9, -1e9, 1e9, -1e9
		for i := 0; i < len(pts); i += 3 {
			dx, dy := pts[i]-e, pts[i+1]-n
			u, v := dx*c+dy*sn, -dx*sn+dy*c
			u0, u1 = math.Min(u0, u), math.Max(u1, u)
			v0, v1 = math.Min(v0, v), math.Max(v1, v)
		}
		o.u16(f.class)
		o.u16(f.fn)
		o.u8(best)
		o.i32(mm(be / bw))
		o.i32(mm(bn / bw))
		o.i32(mm(e))
		o.i32(mm(n))
		o.f32(z0)
		o.f32(z1)
		o.f32(yaw)
		o.f32(u1 - u0)
		o.f32(v1 - v0)
	}
}

func main() {
	dir := os.Args[1]
	par, _ := strconv.Atoi(os.Args[2])
	os.MkdirAll(dir, 0o755)
	jobs := make(chan []string, 1<<16) // filled before the workers start
	sc := bufio.NewScanner(os.Stdin)
	total := 0
	for sc.Scan() {
		p := strings.Fields(sc.Text())
		if len(p) == 3 {
			jobs <- p
			total++
		}
	}
	close(jobs)
	var done, feats, raw, fails int64
	cl := &http.Client{Transport: &http.Transport{Proxy: http.ProxyFromEnvironment, MaxIdleConnsPerHost: par, ForceAttemptHTTP2: false}}
	t0 := time.Now()
	var wg sync.WaitGroup
	for i := 0; i < par; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for j := range jobs {
				base := strings.TrimSuffix(filepath.Base(j[2]), ".gml")
				parts := strings.Split(j[2], "/")
				ward := ""
				for _, p := range parts {
					if strings.Contains(p, "citygml") {
						ward = strings.SplitN(p, "_", 2)[0]
					}
				}
				dst := filepath.Join(dir, j[0]+"_"+ward+"_"+base+".bin")
				if _, e := os.Stat(dst); e == nil {
					atomic.AddInt64(&done, 1)
					continue
				}
				var err error
				for try := 0; try < 4; try++ {
					o := &out{}
					var n int
					var resp *http.Response
					resp, err = cl.Get(j[2]) // transparent gzip
					if err == nil {
						if resp.StatusCode != 200 {
							err = fmt.Errorf("http %d", resp.StatusCode)
						} else {
							cr := &counter{r: resp.Body}
							n, err = process(j[0], cr, o)
							atomic.AddInt64(&raw, cr.n)
						}
						resp.Body.Close()
					}
					if err == nil {
						os.WriteFile(dst+".tmp", o.Bytes(), 0o644)
						os.Rename(dst+".tmp", dst)
						atomic.AddInt64(&feats, int64(n))
						break
					}
					time.Sleep(time.Duration(1+try) * time.Second)
				}
				if err != nil {
					atomic.AddInt64(&fails, 1)
					fmt.Println("FAIL", j[2], err)
				}
				if d := atomic.AddInt64(&done, 1); d%200 == 0 || int(d) == total {
					fmt.Printf("%d/%d files  %.1fM features  %.1f GB xml  %.0fs\n", d, total, float64(atomic.LoadInt64(&feats))/1e6, float64(atomic.LoadInt64(&raw))/1e9, time.Since(t0).Seconds())
				}
			}
		}()
	}
	wg.Wait()
	fmt.Printf("done %d files, %d features, %d failures, %.1f GB, %.0fs\n", total, feats, fails, float64(raw)/1e9, time.Since(t0).Seconds())
}

type counter struct {
	r io.Reader
	n int64
}

func (c *counter) Read(p []byte) (int, error) { n, e := c.r.Read(p); c.n += int64(n); return n, e }
