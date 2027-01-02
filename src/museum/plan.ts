/**
 * Floor plan of the museum. Metres; x = east, z = south, main floor at y = 0.
 *
 *                 time rotunda (octagon, seven doorways)
 *                          │ arch under the bridge
 *   Earth and sky ─ aisle ─┤ great hall ├─ aisle ─ Ancient world (double height)
 *   Deep time     ─ aisle ─┤            ├─ aisle ─ First peoples ─ conservation studio
 *                          │ glazed entrance
 *   upper floor: Medieval and early modern (west), reading room (east); lower floor: temporary exhibition
 */
export const HALL = { x: 11, aisle: 15.5, south: 20, north: -24, up: 6.5, spring: 12.5, crown: 17.5, bay: 5.5 };
export const BAYS = Array.from({ length: 8 }, (_, i) => HALL.south - HALL.bay * (i + 0.5));
/** rotunda: centre z, distance from the centre to the inner wall faces, wall height */
export const ROT = { z: -38.5, a: 12.5, h: 12.5, top: 19.2 };
/** rotation of each doorway frame about the rotunda centre (local +z points outwards); oldest first, clockwise from the left of the entrance */
export const DOORS: [string, number][] = [['carboniferous', -45], ['hellcreek', -90], ['catalhoyuk', -135], ['amarna', 180], ['athens', 135], ['pompeii', 90], ['york', 45]];
export interface Room { id: string; name: string; x0: number; x1: number; z0: number; z1: number; y: number; h: number; paint: string; floor: string; floorTint: string; ceil: string; /** soft general light, W/m² */ general: number }
export const ROOMS = {
  deep: { id: 'deep', name: 'Deep time', x0: -39, x1: -16.1, z0: -4, z1: 19.7, y: 0, h: 5.5, paint: '#3d474b', floor: 'parquet', floorTint: '#5d5148', ceil: '#2a3033', general: 0.5 },
  sky: { id: 'sky', name: 'Earth and sky', x0: -29, x1: -16.1, z0: -23.7, z1: -4.6, y: 0, h: 5.5, paint: '#2b3a52', floor: 'parquet', floorTint: '#584d45', ceil: '#1d2634', general: 0.35 },
  cinema: { id: 'cinema', name: 'Projection room', x0: -39, x1: -29.6, z0: -23.7, z1: -4.6, y: 0, h: 5.5, paint: '#26282b', floor: 'wool', floorTint: '#3a3c42', ceil: '#17191b', general: 0.06 },
  first: { id: 'first', name: 'First peoples', x0: 16.1, x1: 30, z0: 4.6, z1: 19.7, y: 0, h: 5.5, paint: '#a5735a', floor: 'parquet', floorTint: '#8d7a68', ceil: '#8f8375', general: 1 },
  studio: { id: 'studio', name: 'Conservation studio', x0: 30.4, x1: 39, z0: 4.6, z1: 19.7, y: 0, h: 5.5, paint: '#d9dad5', floor: 'rubber', floorTint: '#8d9492', ceil: '#d5d5cf', general: 4 },
  ancient: { id: 'ancient', name: 'Ancient world', x0: 16.1, x1: 39, z0: -23.7, z1: 4, y: 0, h: 10.5, paint: '#b4bba9', floor: 'flag', floorTint: '#ffffff', ceil: '#cfcfc4', general: 0 },
  medieval: { id: 'medieval', name: 'Medieval and early modern', x0: -39, x1: -16.1, z0: -4, z1: 19.7, y: 6.5, h: 5.2, paint: '#5b3540', floor: 'parquet', floorTint: '#7c6552', ceil: '#a79c90', general: 0.9 },
  reading: { id: 'reading', name: 'Reading room', x0: 16.1, x1: 30, z0: 4.6, z1: 19.7, y: 6.5, h: 5.2, paint: '#566b5c', floor: 'parquet', floorTint: '#7c6552', ceil: '#b9b2a2', general: 1.1 },
  under: { id: 'under', name: 'How do we know?', x0: -15.5, x1: 8, z0: -15, z1: 5.5, y: -5.5, h: 4.8, paint: '#b9b4a8', floor: 'concF', floorTint: '#8a877f', ceil: '#6f6d68', general: 0.7 },
} satisfies Record<string, Room>;
export type RoomId = keyof typeof ROOMS;
export const roomAt = (x: number, y: number, z: number): RoomId | 'hall' | 'rotunda' | 'upper' => { for (const k in ROOMS) { const r = ROOMS[k as RoomId]; if (x > r.x0 - 0.3 && x < r.x1 + 0.3 && z > r.z0 - 0.3 && z < r.z1 + 0.3 && y > r.y - 0.6 && y < r.y + r.h) return k as RoomId; } return z < -25.5 ? 'rotunda' : y > 5 ? 'upper' : 'hall'; };
