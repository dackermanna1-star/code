import type { Vec3 } from '../shared/vec';
import type { MapId } from '../world/maps';

/** Camera move behind the title. */
export interface TourShot {
  from: Vec3;
  to: Vec3;
  at: Vec3;
  at2: Vec3;
  secs: number;
}
/** How a map presents itself: names, words and camera moves. */
export interface Place {
  id: MapId;
  name: string;
  tag: string;
  note: string;
  enter: string;
  back: string;
  rebuild: string;
  rebuilt: string;
  /** What the parts of the building are called in the report. */
  rubble: string;
  parts: string;
  /** Shown while loading, in order: materials, structure, light, loads, outside, last things. */
  loading: readonly [string, string, string, string, string, string];
  dead: string;
  tour: readonly TourShot[];
  /** Where every effect is drawn once before play: eye, point looked at, and direction. */
  warm: { eye: Vec3; at: Vec3 };
}

export const PLACES: Record<MapId, Place> = {
  castle: {
    id: 'castle',
    name: 'Castle',
    tag: 'A stone castle, held up by its own weight. Take it down.',
    note: 'Great hall, chapel, towers and courtyard',
    enter: 'Enter the castle',
    back: 'Back to the castle',
    rebuild: 'Rebuild the castle',
    rebuilt: 'The castle stands again',
    rubble: 'of masonry and timber down',
    parts: 'blocks',
    loading: [
      'Quarrying stone',
      'Raising walls',
      'Lighting the torches',
      'Setting the keystones',
      'Weaving tapestries',
      'Filling the powder kegs',
    ],
    dead: 'Buried',
    tour: [
      { from: [15.5, 2.0, 19.5], to: [9, 2.7, 17], at: [-3, 6.5, -8], at2: [-2, 7.4, -14], secs: 15 },
      { from: [0.6, 3.1, -9.6], to: [-0.4, 2.7, -15], at: [0, 4.6, -30], at2: [0.2, 3.6, -30], secs: 13 },
      { from: [-21, 9.5, 21], to: [-14, 11.5, 22.5], at: [0, 5, -6], at2: [4, 6, -12], secs: 14 },
      { from: [8.2, 2.3, -21], to: [10, 2.8, -22.5], at: [11.5, 4.4, -30], at2: [11, 5.4, -30], secs: 11 },
      { from: [30, 13, 44], to: [18, 9, 48], at: [0, 7, 0], at2: [0, 8, -4], secs: 15 },
    ],
    warm: { eye: [0, 2.2, 14], at: [0, 3, 6] },
  },
  penthouse: {
    id: 'penthouse',
    name: 'Penthouse',
    tag: 'The 45th floor in Miami. Glass, marble and an ocean view. Nothing here has to survive.',
    note: '45th floor in Miami: pool, terraces, ocean view',
    enter: 'Enter the penthouse',
    back: 'Back to the penthouse',
    rebuild: 'Rebuild the penthouse',
    rebuilt: 'Everything is new again',
    rubble: 'of concrete, marble and glass down',
    parts: 'parts',
    loading: [
      'Polishing marble',
      'Pouring concrete',
      'Turning on the lights',
      'Hanging the curtain wall',
      'Filling the pool',
      'Chilling the champagne',
    ],
    dead: 'You did not make it',
    tour: [
      { from: [7, 6.4, 9.5], to: [2, 6.6, 9.8], at: [-6, 7, 2], at2: [-9, 7.2, 1], secs: 14 },
      { from: [12, 6.3, 9], to: [12.6, 6.5, 2], at: [18, 6.4, -4], at2: [18, 6.6, -9], secs: 13 },
      { from: [-34, 12, 24], to: [-22, 15, 34], at: [0, 6, 0], at2: [2, 7, 0], secs: 15 },
      { from: [-11.5, 6.2, 8.6], to: [-14, 6.1, 5], at: [-20, 5.6, 2], at2: [-13, 5.6, -1], secs: 13 },
      { from: [6, 13.4, 9], to: [-2, 13.9, 10.5], at: [-10, 12, 16], at2: [-30, 6, 60], secs: 14 },
    ],
    warm: { eye: [2, 6.2, 9], at: [-4, 6.6, 6] },
  },
};
export const PLACE_LIST: readonly Place[] = [PLACES.penthouse, PLACES.castle];
