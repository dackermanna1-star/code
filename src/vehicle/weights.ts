/** Weight options for the player's car. `k` multiplies what the car hits with; speed, grip and braking stay the same. */
export const WEIGHTS = [
  { name: 'Normal', k: 1, note: 'Factory weight. Every crash costs you.' },
  { name: 'Heavy', k: 4, note: 'Shoves cars aside, but still slows down and takes damage.' },
  { name: 'Tank', k: 15, note: 'Smashes through traffic. Trucks slow you a little.' },
  { name: 'Freight train', k: 60, note: 'Nothing on wheels stops you. Buildings still do.' },
] as const;
