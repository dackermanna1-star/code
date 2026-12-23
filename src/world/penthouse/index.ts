import { Mat, type MatId } from '../../shared/materials';
import { Builder } from '../builder';
import type { Ground } from '../ground';
import type { WorldDef } from '../types';
import { bar, bath, bedroom, closet, dining, foyer, kitchen, living, poolHall, rooms45, walls45 } from './floor45';
import { balcony, cinema, gallery, games, gym, library, lounge, rooms46, walls46 } from './floor46';
import { roofDeck, site, terraces } from './outside';
import { EDGE, hollow, outside, POOL, SPAWN, STAIRS, TERRACE, Y44 } from './plan';
import { piecesAt, shell } from './shell';

/** Height of the sea below the tower. */
export const SEA = -153;
export const PENTHOUSE_GROUND: Ground = {
  height: (x, z) => (outside(x, z) < TERRACE - 0.3 ? Y44 : SEA),
  soft: false,
  mat: Mat.Concrete,
  abyss: -60,
  plate: { outline: EDGE, top: Y44 },
};

const wet = (x: number, z: number): boolean => x > POOL.x0 && x < POOL.x1 && z > POOL.z0 && z < POOL.z1;
/** Floor finishes of the main storey. */
const f45 = (x: number, z: number): MatId | null => {
  if (wet(x, z)) return null;
  if (x < -9.75) return z > -2.25 ? Mat.Oakfloor : Mat.Marblefloor;
  return Mat.Marblefloor;
};
const f46 = (x: number, z: number): MatId | null => (hollow(x, z) ? null : Mat.Oakfloor);
const well = (x: number, z: number): boolean =>
  z > -0.75 && z < 0.75 && x > STAIRS.roof.x - 0.4 && x < STAIRS.roof.x + STAIRS.steps * STAIRS.run + 0.3;
const roof = (x: number, z: number): MatId | null => (well(x, z) ? null : Mat.Terrace);

export function buildPenthouse(seed = 4501): WorldDef {
  const b = new Builder(32768, seed);
  shell(b, { f45, f46, roof }, piecesAt([-1, 12], [0.6, 12], [4, -12], [16, 11.3]), piecesAt([-4, -12]));
  walls45(b);
  walls46(b);
  living(b);
  foyer(b);
  bar(b);
  kitchen(b);
  dining(b);
  bedroom(b);
  bath(b);
  closet(b);
  poolHall(b);
  gallery(b);
  library(b);
  gym(b);
  cinema(b);
  games(b);
  lounge(b);
  balcony(b);
  terraces(b);
  roofDeck(b);
  site(b);
  rooms45(b);
  rooms46(b);
  return b.world(SPAWN, 0);
}
