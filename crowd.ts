import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALF, N, RIVER, pts, tan, inTunnel } from './track';

const part = (w: number, h: number, d: number, x: number, y: number) => new THREE.BoxGeometry(w,h,d).translate(x,y,0);

// Instanced people behind the barriers: most stroll, some stand and watch; all cheer as the car passes
export function buildCrowd(scene: THREE.Scene) {
  const open = (i: number) => !inTunnel(i) && Math.abs(pts[i].x) > RIVER+4;
  let seed = 41; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
  const people: { at: number; off: number; speed: number; phase: number; size: number }[] = [];
  while (people.length < 320) {
    // half the crowd gathers around the start line
    const at = people.length < 150 ? (rnd()*70 - 25 + N) % N : rnd()*N, side = rnd() < .5 ? -1 : 1;
    if (!open(Math.floor(at))) continue;
    people.push({ at, off: side*(HALF + .95 + rnd()*.7), speed: rnd() < .55 ? (rnd()-.5)*1.6 : 0, phase: rnd()*9, size: .9 + rnd()*.25 });
  }
  const layer = (geo: THREE.BufferGeometry, colors: number[]) => {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .8, emissive: 0x14100c }), people.length);
    people.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(colors[Math.floor(rnd()*colors.length)])));
    mesh.frustumCulled = false; scene.add(mesh); return mesh;
  };
  const shirts = [0xd9534f,0x3f7fbf,0xe8d8b0,0x4aa37a,0x8a5ab0,0xf0a030,0xeeeeee];
  const legs = layer(mergeGeometries([part(.17,.8,.2,-.11,.4), part(.17,.8,.2,.11,.4)]), [0x22283a,0x3a3030,0x2d3b55]);
  const torso = layer(part(.46,.66,.26,0,1.13), shirts);
  const head = layer(new THREE.SphereGeometry(.17,10,8).translate(0,1.66,0), [0xc68e63,0xa9734b,0xe0ac7e,0x8d5a3b]);
  const armsDown = layer(mergeGeometries([part(.1,.62,.14,-.29,1.12), part(.1,.62,.14,.29,1.12)]), shirts);
  const armsUp = layer(mergeGeometries([part(.1,.62,.14,-.29,1.68), part(.1,.62,.14,.29,1.68)]), shirts);

  const o = new THREE.Object3D(), hidden = new THREE.Matrix4().makeScale(0,0,0);
  let time = 0;
  return (car: THREE.Vector3, dt: number) => {
    time += dt;
    people.forEach((q, k) => {
      if (q.speed) {
        const next = (q.at + q.speed*dt/1.5 + N) % N;
        if (open(Math.floor(next))) q.at = next; else q.speed = -q.speed;
      }
      const i = Math.floor(q.at), f = q.at - i, a = pts[i], b = pts[(i+1)%N], t = tan[i];
      o.position.set(a.x + (b.x-a.x)*f + t.z*q.off, 0, a.z + (b.z-a.z)*f - t.x*q.off);
      const cheering = o.position.distanceToSquared(car) < 26*26;
      o.position.y = cheering ? Math.abs(Math.sin(time*7 + q.phase))*.3 : q.speed ? Math.abs(Math.sin(time*6 + q.phase))*.06 : 0;
      // face the car when cheering, otherwise face the way they walk or the road
      o.rotation.y = cheering ? Math.atan2(car.x - o.position.x, car.z - o.position.z)
        : q.speed ? Math.atan2(t.x*q.speed, t.z*q.speed) : Math.atan2(-t.z*q.off, t.x*q.off);
      o.scale.setScalar(q.size); o.updateMatrix();
      for (const m of [legs, torso, head]) m.setMatrixAt(k, o.matrix);
      armsDown.setMatrixAt(k, cheering ? hidden : o.matrix);
      armsUp.setMatrixAt(k, cheering ? o.matrix : hidden);
    });
    for (const m of [legs, torso, head, armsDown, armsUp]) m.instanceMatrix.needsUpdate = true;
  };
}
