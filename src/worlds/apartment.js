import * as THREE from 'three';
import { World } from '../world.js';
import { makeSky } from '../sky.js';
const V = THREE.Vector3;
export async function buildApartment(sim) {
  const w = new World(sim, 'apartment', { sunOn: true, spill: true, omniRooms: ['living', 'bedroom2', 'primary'], noSun: ['foyer', 'storage', 'laundry', 'closet', 'office', 'bath', 'hall'], media: 'none' });
  w.env.uSunDir.value.set(-.5, .6, .62).normalize(); await w.load('apartment'); const ext = w.room('ext');
  const win = (r, x0, x1, y0, y1, z) => w.rooms[r].opens.push({ q: [new V(x0, y0, z), new V(x1, y0, z), new V(x1, y1, z), new V(x0, y1, z)], to: ext });
  win('living', .2, 8.4, .03, 2.84, 0); win('dining', 9, 12.2, .03, 2.7, 0); win('kitchen', 13.3, 16.7, 1.02, 2.6, 0); win('primary', 17.95, 22.75, .03, 2.84, 0); win('office', 9.1, 11.6, .75, 2.65, -12); win('bedroom2', 13.3, 16.4, .5, 2.65, -12.6); win('bath', 18.1, 20.05, .95, 2.6, -12.6); w.rooms.balcony.opens.push({ q: [], to: ext }); win('bedroom2', 13, 16.5, 3, 3.01, -10.25); w.rooms.bedroom2.opens.at(-1).q = [new V(13, 3, -8.75), new V(16.5, 3, -8.75), new V(16.5, 3, -11.75), new V(13, 3, -11.75)];
  w.sky = makeSky(w, { sky: 'day', sunC: [1, .82, .58] }); w.shadowBox = new THREE.Box3(new V(-.4, -.3, -13), new V(23.6, 3.6, 2.6));
  w.light = { sky: new THREE.Color(3.4, 3.4, 3.5), sun: new THREE.Color(2.6, 2.6, 2.6), sunI: new THREE.Color(5.2, 4.16, 3.0), lamp: 1 };
  const R = (rooms, pos, box, size = 256, see) => ({ rooms, pos, box, size, see }); w.probes = [R(['living', 'dining', 'kitchen'], [8.2, 1.45, -2.9], [0, 0, -6, 17.4, 3, 0]), R(['foyer'], [1.7, 1.5, -10.1], [0, 0, -12.6, 3.4, 3, -7.8]), R(['hall'], [7, 1.5, -6.9], [0, 0, -7.65, 17.4, 2.7, -6.15]), R(['primary'], [19.6, 1.6, -3.4], [17.55, 0, -7.65, 23.15, 3, 0]), R(['bath'], [19, 1.6, -10], [17.55, 0, -12.6, 20.6, 3, -7.8]), R(['closet'], [21.95, 1.5, -10.2], [20.75, 0, -12.6, 23.15, 2.85, -7.8]), R(['bedroom2'], [14.6, 1.6, -9.8], [12.35, 0, -12.6, 17.4, 3, -7.8]), R(['office'], [10.3, 1.5, -9.6], [8.45, 0, -12, 12.2, 3, -7.8]), R(['laundry'], [7, 1.5, -9.2], [5.75, 0, -11, 8.3, 2.7, -7.8]), R(['storage'], [4.55, 1.5, -9], [3.55, 0, -10.4, 5.6, 2.7, -7.8]), R(['balcony'], [12, 1.6, 1.4], null, 256)]; return w;
}
