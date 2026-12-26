// The Verge: the light. No sun: a white sky, no shadows, everything a little wet. The only colours are what grows, and what warns.
export function light(L, S) {
  const E = (x, o) => L.env(x, { fogA: [.20, .215, .215], fogB: [.52, .55, .55], fogP: [12, .012, .05, 0], ambLo: [.10, .105, .10], ambHi: [.22, .235, .245], exposure: 1.05, sky: 1, skyH: [.62, .65, .66], skyZ: [.42, .46, .50], cloud: .7, wind: .3, hero: .06, vig: .3, motes: 0, ...o }), C = (x, d, o) => L.cam(x, { d, ...o });
  E(0, {}); C(0, 7, {});
  void S;
}
