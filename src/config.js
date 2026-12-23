// steps/vol: storm ray-march quality. grass: instances. scale: internal resolution multiplier (dynamic range below it).
export const QUALITY = {
  low: { label: 'Performance', steps: 52, vol: .30, msaa: 0, shadow: 1024, shadowFar: 90, grass: 9000, far: 7, trees: .6, rain: 3500, debris: 2600, scale: .72, dpr: 1, mirrors: 1 },
  medium: { label: 'Balanced (M1 Air)', steps: 68, vol: .36, msaa: 2, shadow: 1536, shadowFar: 130, grass: 20000, far: 9, trees: .85, rain: 6000, debris: 5000, scale: .9, dpr: 1.25, mirrors: 2 },
  high: { label: 'High', steps: 88, vol: .45, msaa: 4, shadow: 2048, shadowFar: 170, grass: 34000, far: 11, trees: 1, rain: 9000, debris: 8000, scale: 1, dpr: 1.5, mirrors: 3 },
  ultra: { label: 'Ultra', steps: 120, vol: .6, msaa: 4, shadow: 3072, shadowFar: 220, grass: 56000, far: 13, trees: 1, rain: 12000, debris: 12000, scale: 1, dpr: 2, mirrors: 3 } };
