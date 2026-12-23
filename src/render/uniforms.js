// Uniforms shared by every patched material. Mutate `.value`; all programs see it.
import * as THREE from 'three';
const v = value => ({ value });
export const U = {
  uH: { value: 720 }, uTime: v(0), uRoom: v(new Float32Array(10).fill(1)), uExt: v(1), uGA: v(1), uGB: v(1), uAmb: v(new THREE.Color(.012, .017, .026)), uDim: v(new THREE.Vector4(0, 0, 0, 0)), uTintA: v(new THREE.Color(1, 1, 1)),
  uRoomMap: v(null), uRoomMapT: v(new THREE.Vector4()), uNoise: v(null), uLot: v(null), uPuddle: v(null),
  uPI_A: v(null), uPI_B: v(null), uPE_A: v(null), uPE_B: v(null), uPIo: v(new THREE.Vector3()), uPId: v(new THREE.Vector3()), uPIn: v(new THREE.Vector3()), uPEo: v(new THREE.Vector3()), uPEd: v(new THREE.Vector3()), uPEn: v(new THREE.Vector3()),
  uLmIA: v(null), uLmIB: v(null), uLmEA: v(null), uLmEB: v(null), uLmScale: v(new THREE.Vector4(1, 1, 1, 1)),
  uWet: v(0), uRain: v(0), uRefl: v(null), uReflM: v(new THREE.Matrix4()), uReflOn: v(0), uReflY: v(0), uCanopy: v(new THREE.Vector4()), uEnvLum: v(new THREE.Vector2(1, 1)),
  uFogCol: v(new THREE.Color(.01, .014, .02)), uFogDen: v(.018), uFogGlow: v(new THREE.Color(.1, .1, .09)), uWind: v(.2), uWrong: v(0),
};
