import * as THREE from 'three';
export const HALF = 8, N = 600, RIVER = 30;
export const curve = new THREE.CatmullRomCurve3(
  [[-60,-120],[40,-120],[120,-100],[150,-20],[130,60],[150,110],[90,135],[30,120],[-30,120],[-90,135],[-150,90],[-115,30],[-160,-35],[-135,-105]]
    .map(([x,z]) => new THREE.Vector3(x,0,z)), true, 'centripetal');
export const pts = curve.getSpacedPoints(N).slice(0, N);
export const tan = pts.map((_, i) => pts[(i+1)%N].clone().sub(pts[(i+N-1)%N]).normalize());
export const inTunnel = (i: number) => i > N*.23 && i < N*.34;

export function nearest(x: number, z: number) {
  let best = 0, d = Infinity;
  pts.forEach((p, i) => { const q = (p.x-x)**2 + (p.z-z)**2; if (q < d) { d = q; best = i; } });
  return { i: best, d: Math.sqrt(d) };
}
