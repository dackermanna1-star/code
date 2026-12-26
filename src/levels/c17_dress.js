export const TOWER = { x0: 203, x1: 221 };
export function ground() { }
export const busMesh = k => k.mat('steel').box(0, 0, 0, 2.5, 3, 11);
export const carA = k => k.mat('steel').box(0, 0, 0, 4.3, 1.36, 1.6), carB = carA, tramMesh = k => k.mat('steel').box(0, 0, 0, 11, 2.9, 2.2), stairMesh = k => k.mat('conc').box(0, 0, 0, 1, 1, 1);
export const benchMesh = k => k.mat('wood').box(0, 0, 0, 1.9, .86, .5), binMesh = benchMesh, stoveMesh = benchMesh;
export const shields = () => () => { };
export const slabPeople = () => () => { };
export const child = L => L.npc({ x: 178.6, y: 0, z: -1.15, yaw: -Math.PI / 2, clip: 'Idle' });
export const tower = () => () => { };
export function light(L) { L.env(0, { ambLo: [.03, .034, .036], ambHi: [.05, .058, .064] }); L.cam(0, {}); }
