import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { nearest, pts } from './track';
import { pbr } from './materials';

export type Building = { x: number; z: number; w: number; h: number; old: boolean };

// Kit pieces are built from primitives. Each faces +z, with its back against the wall.
const part = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w,h,d).translate(x,y,z);
const rail: THREE.BufferGeometry[] = [part(1.7,.07,.07, 0,.8,.72), part(.07,.07,.72, -.82,.8,.36), part(.07,.07,.72, .82,.8,.36)];
for (let k = 0; k <= 6; k++) rail.push(part(.05,.8,.05, -.82 + k*.273,.4,.72));
const KIT = {
  slab: part(1.8,.18,.8, 0,0,.4),
  rail: mergeGeometries(rail),
  shutter: mergeGeometries([part(.34,1.35,.08, -.72,0,.08), part(.34,1.35,.08, .72,0,.08)]),
  ac: mergeGeometries([part(.8,.5,.35, 0,0,.18), part(.5,.06,.05, 0,0,.38)]),
  cornice: part(1,.35,.45, 0,0,.12),
  dish: mergeGeometries([new THREE.SphereGeometry(.7,12,6,0,Math.PI*2,0,.8).rotateX(-Math.PI/2).translate(0,1.3,.5), part(.08,1,.08, 0,.5,0)]),
  tank: mergeGeometries([new THREE.CylinderGeometry(.75,.75,1.5,12).translate(0,1.55,0), part(.1,.8,.1, -.5,.4,0), part(.1,.8,.1, .5,.4,0)]),
  room: part(2.6,2,2.4, 0,1,0),
};
type Piece = keyof typeof KIT;

export function dressBuildings(scene: THREE.Scene, buildings: Building[]) {
  const placed = Object.fromEntries(Object.keys(KIT).map(k => [k, [] as THREE.Matrix4[]])) as Record<Piece, THREE.Matrix4[]>;
  let seed = 23; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
  const o = new THREE.Object3D();
  const put = (piece: Piece, x: number, y: number, z: number, ry = 0, sx = 1) => {
    o.position.set(x,y,z); o.rotation.y = ry; o.scale.set(sx,1,1); o.updateMatrix(); placed[piece].push(o.matrix.clone());
  };

  for (const b of buildings) {
    const n = nearest(b.x, b.z);
    if (n.d > 48) continue; // only what the driver can see up close
    const road = pts[n.i], cols = Math.max(2, Math.floor(b.w/2.2)), gap = b.w/cols;
    const style = Math.floor(rnd()*3);
    for (let face = 0; face < 4; face++) {
      const a = face*Math.PI/2, nx = Math.sin(a), nz = Math.cos(a);
      if (nx*(road.x-b.x) + nz*(road.z-b.z) <= 0) continue; // faces turned away from the road stay bare
      const on = (off: number, y: number, piece: Piece, sx = 1) =>
        put(piece, b.x + nx*b.w/2 + nz*off, y, b.z + nz*b.w/2 - nx*off, a, sx);
      for (let y = 2; y < b.h-1; y += 2.8) for (let c = 0; c < cols; c++) {
        const off = -b.w/2 + gap*(c+.5), r = rnd(), fit = Math.min(1, gap/1.9);
        if (y > 4 && (c + style) % (b.old ? 2 : 3) === 0) { on(off, y-.75, 'slab', fit); on(off, y-.7, 'rail', fit); }
        if (b.old && r < .5) on(off, y, 'shutter', fit);
        if (r > .84) on(off + .2, y-1.15, 'ac');
      }
      on(0, b.h-.1, 'cornice', b.w + .5);
      if (b.old) on(0, 3.6, 'cornice', b.w + .2);
    }
    const spot = () => (rnd()-.5)*(b.w-2.6);
    if (b.old) for (let k = 0; k < 3; k++) put('dish', b.x + spot(), b.h, b.z + spot(), rnd()*.8 - .4);
    put(b.old ? 'tank' : 'room', b.x + spot(), b.h, b.z + spot());
  }

  const stone = pbr(0xd2ae7c), wood = pbr(0x2f5c58), metal = pbr(0x8d94a6, 'metal'), iron = pbr(0x3c3438, 'metal');
  stone.emissive.set(0x2a1a0c);
  const skin: Record<Piece, THREE.Material> = { slab: stone, rail: iron, shutter: wood, ac: metal, cornice: stone, dish: metal, tank: metal, room: stone };
  for (const k of Object.keys(KIT) as Piece[]) {
    const mesh = new THREE.InstancedMesh(KIT[k], skin[k], placed[k].length);
    placed[k].forEach((m, i) => mesh.setMatrixAt(i, m));
    scene.add(mesh);
  }
}
