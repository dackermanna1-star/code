// Navigation graph over both floors, the escalators and the stairwell: a shared flow field toward the player plus A* for roaming.
const DX = [1, 1, 0, -1, -1, -1, 0, 1],
  DZ = [0, 1, 1, 1, 0, -1, -1, -1];
export class Nav {
  constructor(view) {
    const { cs, x0, z0, nx, nz } = view.L.nav;
    Object.assign(this, { cs, x0, z0, nx, nz });
    const D = view.nav,
      N = (this.N = D.length / 4);
    this.x = new Float32Array(N);
    this.z = new Float32Array(N);
    this.y = new Float32Array(N);
    this.room = new Uint8Array(N);
    this.cost = new Float32Array(N);
    this.gate = new Int16Array(N).fill(-1);
    this.cell = new Int32Array(nx * nz * 2).fill(-1);
    this.next = new Int32Array(N).fill(-1);
    const ix = new Int16Array(N),
      iz = new Int16Array(N);
    for (let i = 0; i < N; i++) {
      ix[i] = D[i * 4];
      iz[i] = D[i * 4 + 1];
      this.x[i] = x0 + (ix[i] + 0.5) * cs;
      this.z[i] = z0 + (iz[i] + 0.5) * cs;
      this.y[i] = D[i * 4 + 2] / 100;
      this.room[i] = D[i * 4 + 3] & 255;
      this.cost[i] = (D[i * 4 + 3] >> 8) & 2 ? 1.7 : 1;
      const k = iz[i] * nx + ix[i];
      this.next[i] = this.cell[k];
      this.cell[k] = i;
    }
    for (let k = 0; k < this.cell.length; k++) {
      let prev = -1;
      for (let i = this.cell[k]; i >= 0; i = this.next[i]) {
        let low = false;
        for (let j = this.cell[k]; j >= 0; j = this.next[j]) if (j !== i && this.y[j] > this.y[i] && this.y[j] - this.y[i] < 1.9) low = true;
        if (low) {
          if (prev < 0) this.cell[k] = this.next[i];
          else this.next[prev] = this.next[i];
        } else prev = i;
      }
    } // drop pockets with no headroom under escalators and stairs
    this.nb = new Int32Array(N * 8).fill(-1);
    const at = (x, z, y) => {
      if (x < 0 || z < 0 || x >= nx || z >= nz) return -1;
      for (let i = this.cell[z * nx + x]; i >= 0; i = this.next[i]) if (Math.abs(this.y[i] - y) < 0.42) return i;
      return -1;
    };
    for (let i = 0; i < N; i++)
      for (let k = 0; k < 8; k++) {
        const j = at(ix[i] + DX[k], iz[i] + DZ[k], this.y[i]);
        if (j < 0) continue;
        if (k & 1 && (at(ix[i] + DX[k], iz[i], this.y[i]) < 0 || at(ix[i], iz[i] + DZ[k], this.y[i]) < 0)) continue;
        this.nb[i * 8 + k] = j;
      }
    this.dist = new Float32Array(N).fill(1e9);
    this.gates = [];
    this.src = -1;
    this.g = new Float32Array(N);
    this.from = new Int32Array(N);
    this.seen = new Int32Array(N);
    this.run = 0;
    this.buckets = Array.from({ length: 512 }, () => []);
  }
  node(x, y, z, r = 3) {
    const cx = Math.floor((x - this.x0) / this.cs),
      cz = Math.floor((z - this.z0) / this.cs);
    let b = -1,
      bd = 1e9;
    for (let d = 0; d <= r; d++) {
      for (let i = -d; i <= d; i++)
        for (let j = -d; j <= d; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== d) continue;
          const a = cx + i,
            c = cz + j;
          if (a < 0 || c < 0 || a >= this.nx || c >= this.nz) continue;
          for (let n = this.cell[c * this.nx + a]; n >= 0; n = this.next[n]) {
            const e = Math.hypot(this.x[n] - x, this.z[n] - z) + Math.abs(this.y[n] - y) * 3;
            if (e < bd && Math.abs(this.y[n] - y) < 1.6) {
              bd = e;
              b = n;
            }
          }
        }
      if (b >= 0 && d > 0) return b;
    }
    return b;
  }
  // gate: a door or shutter region whose passage cost can change (Infinity = blocked)
  addGate(x0, x1, z0, z1, y, cost) {
    const id = this.gates.length;
    this.gates.push(cost);
    for (let i = 0; i < this.N; i++)
      if (this.x[i] >= x0 && this.x[i] <= x1 && this.z[i] >= z0 && this.z[i] <= z1 && Math.abs(this.y[i] - y) < 0.8) this.gate[i] = id;
    return id;
  }
  setGate(id, c) {
    if (this.gates[id] !== c) {
      this.gates[id] = c;
      this.src = -1;
    }
  }
  flow(x, y, z) {
    const s = this.node(x, y, z);
    if (s < 0 || s === this.src) return false;
    this.src = s;
    const { dist, nb, cost, gate, gates, buckets } = this;
    dist.fill(1e9);
    for (const b of buckets) b.length = 0;
    dist[s] = 0;
    buckets[0].push(s);
    let cur = 0,
      left = 1;
    while (left > 0) {
      const b = buckets[cur & 511];
      while (b.length) {
        const n = b.pop();
        left--;
        const d = dist[n];
        if (Math.floor(d * 4) < cur) continue;
        for (let k = 0; k < 8; k++) {
          const m = nb[n * 8 + k];
          if (m < 0) continue;
          let c = (k & 1 ? 1.4142 : 1) * cost[m];
          if (gate[m] >= 0) {
            const g = gates[gate[m]];
            if (g === Infinity) continue;
            c += g;
          }
          const e = d + c;
          if (e < dist[m]) {
            dist[m] = e;
            buckets[Math.floor(e * 4) & 511].push(m);
            left++;
          }
        }
      }
      cur++;
      if (cur > 4000) break;
    }
    return true;
  }
  // steering target along the flow field with string pulling
  steer(n, out, ahead = 9) {
    let c = n,
      best = n;
    for (let i = 0; i < ahead; i++) {
      let b = -1,
        bd = this.dist[c];
      for (let k = 0; k < 8; k++) {
        const m = this.nb[c * 8 + k];
        if (m >= 0 && this.dist[m] < bd) {
          bd = this.dist[m];
          b = m;
        }
      }
      if (b < 0) break;
      c = b;
      if (i === 0 || this.clear(n, c)) best = c;
      else break;
    }
    out.x = this.x[best];
    out.y = this.y[best];
    out.z = this.z[best];
    out.n = best;
    return best !== n;
  }
  clear(a, b) {
    const dx = this.x[b] - this.x[a],
      dz = this.z[b] - this.z[a],
      l = Math.hypot(dx, dz),
      n = Math.ceil(l / (this.cs * 0.5));
    let y = this.y[a];
    for (let i = 1; i < n; i++) {
      const t = i / n,
        cx = Math.floor((this.x[a] + dx * t - this.x0) / this.cs),
        cz = Math.floor((this.z[a] + dz * t - this.z0) / this.cs);
      let hit = -1,
        hd = 0.5;
      const want = this.y[a] + (this.y[b] - this.y[a]) * t;
      for (let k = this.cell[cz * this.nx + cx]; k >= 0; k = this.next[k]) {
        const d = Math.abs(this.y[k] - want);
        if (d < hd) {
          hd = d;
          hit = k;
        }
      }
      if (hit < 0 || (this.gate[hit] >= 0 && this.gates[this.gate[hit]] !== 0) || Math.abs(this.y[hit] - y) > 0.5) return false;
      y = this.y[hit];
    }
    return true;
  }
  path(a, b, lim = 6000) {
    if (a < 0 || b < 0) return null;
    const run = ++this.run,
      { g, from, seen, nb, cost, gate, gates } = this,
      heap = [],
      push = (n, f) => {
        let i = heap.length;
        heap.push([f, n]);
        while (i) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= heap[i][0]) break;
          [heap[p], heap[i]] = [heap[i], heap[p]];
          i = p;
        }
      },
      pop = () => {
        const r = heap[0],
          l = heap.pop();
        if (heap.length) {
          heap[0] = l;
          let i = 0;
          for (;;) {
            let c = i * 2 + 1;
            if (c >= heap.length) break;
            if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
            if (heap[i][0] <= heap[c][0]) break;
            [heap[i], heap[c]] = [heap[c], heap[i]];
            i = c;
          }
        }
        return r[1];
      };
    const h = n => (Math.hypot(this.x[n] - this.x[b], this.z[n] - this.z[b]) + Math.abs(this.y[n] - this.y[b]) * 2) / this.cs;
    g[a] = 0;
    seen[a] = run;
    from[a] = -1;
    push(a, h(a));
    let k = 0;
    while (heap.length && k++ < lim) {
      const n = pop();
      if (n === b) {
        const p = [];
        for (let i = b; i >= 0; i = from[i]) p.push(i);
        return p.reverse();
      }
      for (let q = 0; q < 8; q++) {
        const m = nb[n * 8 + q];
        if (m < 0) continue;
        let c = (q & 1 ? 1.4142 : 1) * cost[m];
        if (gate[m] >= 0) {
          if (gates[gate[m]] === Infinity) continue;
          c += gates[gate[m]];
        }
        const e = g[n] + c;
        if (seen[m] !== run || e < g[m]) {
          seen[m] = run;
          g[m] = e;
          from[m] = n;
          push(m, e + h(m));
        }
      }
    }
    return null;
  }
  randomNear(x, y, z, r, rng) {
    for (let k = 0; k < 14; k++) {
      const a = rng.next() * 6.283,
        q = r * (0.35 + 0.65 * rng.next()),
        n = this.node(x + Math.cos(a) * q, y, z + Math.sin(a) * q, 1);
      if (n >= 0 && this.cost[n] < 1.5) return n;
    }
    return -1;
  }
}
