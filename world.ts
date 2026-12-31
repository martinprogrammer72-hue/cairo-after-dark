import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildLandmarks } from './landmarks';
import { dressBuildings, type Building } from './kit';
import { HALF, RIVER, pts, tan, inTunnel, nearest } from './track';

import { pbr, worldUVs } from './materials';

const geo = new THREE.BoxGeometry(1,1,1);
export const mat = (color: number, glow = false) => glow
  ? new THREE.MeshBasicMaterial({ color }) : pbr(color);
export function box(parent: THREE.Object3D, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) {
  const b = new THREE.Mesh(geo, m);
  b.scale.set(w,h,d); b.position.set(x,y,z); b.rotation.y = ry; parent.add(b); return b;
}

// Static scenery: one mesh per material keeps draw calls low on phones
export function merge(from: THREE.Group, to: THREE.Scene) {
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  from.updateMatrixWorld(true);
  for (const m of from.children as THREE.Mesh[]) {
    const key = m.material as THREE.Material;
    if (!by.has(key)) by.set(key, []);
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
    if (key.userData.tile) worldUVs(g, key.userData.tile);
    by.get(key)!.push(g);
  }
  by.forEach((list, m) => to.add(new THREE.Mesh(mergeGeometries(list), m)));
}

export function buildWorld(target: THREE.Scene) {
  const scene = new THREE.Group();
  const land = mat(0x1d1a2b), water = mat(0x0f4c5c), road = pbr(0x2b2d38,'asphalt'), amber = mat(0xffb347,true),
    teal = mat(0x3ee6c8,true), stone = pbr(0x6d665c,'masonry'), wall = pbr(0x3a3548,'concrete'), white = mat(0xddddcc,true);
  box(scene, land, 220,4,420, -RIVER-110,-2.1,0); box(scene, land, 220,4,420, RIVER+110,-2.1,0);
  box(scene, water, RIVER*2,1,420, 0,-4,0);
  for (let i = 0; i < 70; i++) box(scene, i%2 ? amber : teal, .5,.05,4+i%5, -26+(i*17)%52, -3.45, -200+(i*47)%400);

  pts.forEach((p, i) => {
    const t = tan[i], a = Math.atan2(t.x,t.z), sx = t.z, sz = -t.x;
    const side = (m: THREE.Material, off: number, w: number, h: number, d: number, y: number) =>
      box(scene, m, w,h,d, p.x+sx*off, y, p.z+sz*off, a);
    const bridge = Math.abs(p.x) < RIVER+3;
    box(scene, road, HALF*2, .2, 4, p.x, -.1 + (i%2)*.004, p.z, a);
    if (i%6 < 3) side(white, 0, .25,.02,1.6, .03);
    for (const s of [-1,1]) {
      if (inTunnel(i)) side(wall, s*(HALF+1.2), 1,9,2.6, 4.5);
    }
    if (inTunnel(i)) { side(wall, 0, HALF*2+3.4,.6,2.6, 9.2); if (i%5 === 0) side(amber, 0, 5,.1,.5, 8.8); }
  });
  // start gantry
  const p = pts[12], t = tan[12], a = Math.atan2(t.x,t.z);
  for (const s of [-1,1]) box(scene, white, .6,8,.6, p.x+t.z*s*9, 4, p.z-t.x*s*9);
  box(scene, amber, 18.6,.25,.3, p.x,8,p.z, a);

  // windows: warm, cool or dark; old streets lean warm, new streets lean cool
  const panes: THREE.Matrix4[][] = [[], [], [], []], dummy = new THREE.Object3D();
  let ws = 11; const wr = () => (ws = (ws*16807) % 2147483647) / 2147483647;
  const addWindows = (x: number, z: number, w: number, h: number, old: boolean) => {
    const cols = Math.max(2, Math.floor(w/2.2)), gap = w/cols;
    for (let face = 0; face < 4; face++) for (let y = 2; y < h-1; y += 2.8) for (let c = 0; c < cols; c++) {
      const r = wr(), warm = wr() < (old ? .85 : .3);
      const kind = r < .45 ? 3 : !warm ? 2 : r < .75 ? 0 : 1; // 3 = dark
      const a = face*Math.PI/2, off = -w/2 + gap*(c+.5), out = w/2 + .03;
      dummy.position.set(x + Math.sin(a)*out + Math.cos(a)*off, y, z + Math.cos(a)*out - Math.sin(a)*off);
      dummy.rotation.y = a; dummy.scale.set(gap*.5, 1.3, .06); dummy.updateMatrix();
      panes[kind].push(dummy.matrix.clone());
    }
  };

  const buildings: Building[] = [];
  let seed = 7; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
  const sand = [0x8a6a45,0x9c7b52,0x6f5440].map(c => pbr(c,'masonry')), glass = [0x26335c,0x33264f,0x1f3f52].map(c => pbr(c,'glass'));
  for (const m of sand) m.emissive.set(0x35210f);
  for (const m of glass) m.emissive.set(0x14121a);
  for (let k = 0; k < 900; k++) {
    const x = rnd()*440-220, z = rnd()*380-190, old = x < 0;
    const w = 5+rnd()*7, h = old ? 4+rnd()*8 : 10+rnd()*30;
    if (Math.abs(x) < RIVER+w || nearest(x,z).d < HALF+4+w*.75) continue;
    box(scene, (old ? sand : glass)[k%3], w,h,w, x,h/2,z);
    addWindows(x, z, w, h, old);
    buildings.push({ x, z, w, h, old });
    if (old && k%9 === 0) { box(scene, stone, 2,26,2, x,13,z); box(scene, stone, 3.4,.8,3.4, x,20,z); box(scene, amber, 1,2,1, x,27,z); }
  }
  buildLandmarks(scene);
  merge(scene, target);
  dressBuildings(target, buildings);
  [0xffb347, 0xffe0a3, 0x9fd8ff, 0x0c0f1c].forEach((color, k) => {
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1), mat(color, true), panes[k].length);
    panes[k].forEach((m, i) => mesh.setMatrixAt(i, m));
    target.add(mesh);
  });
}

