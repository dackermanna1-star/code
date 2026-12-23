import * as THREE from 'three';

/** Instanced quad with one interleaved, streamed buffer of vec4 attributes. */
export function dataAttribute(
  cap: number,
  names: string[],
  base?: THREE.BufferGeometry,
): [THREE.InstancedBufferGeometry, THREE.InstancedInterleavedBuffer] {
  const g = new THREE.InstancedBufferGeometry(),
    stride = names.length * 4,
    buf = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * stride), stride, 1);
  buf.setUsage(THREE.DynamicDrawUsage);
  if (base) {
    for (const [k, a] of Object.entries(base.attributes)) g.setAttribute(k, a as THREE.BufferAttribute);
    g.setIndex(base.index);
  } else {
    g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
  }
  names.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
  g.instanceCount = 0;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  return [g, buf];
}
