import * as THREE from 'three';
import { HALF, RIVER, pts, tan } from './track';
import { box, mat } from './world';
import { pbr } from './materials';

export function buildLandmarks(g: THREE.Group) {
  const stone = pbr(0x8b8170,'masonry'), steel = pbr(0x55617f,'metal'), bronze = pbr(0x6a5030,'metal'), concrete = pbr(0xc3a77a,'concrete');
  const amber = mat(0xffb347, true), teal = mat(0x3ee6c8, true), warm = mat(0xffdf9a, true);
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(x,y,z); g.add(mesh); return mesh;
  };
  const tube = (p: THREE.Vector3[], r: number, m: THREE.Material) =>
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), p.length*3, r, 6), m);

  // Cairo Tower: round shaft, diamond lattice, flared lotus crown, mast
  const T = (y: number, r: number, a: number) => new THREE.Vector3(Math.cos(a)*r, y, 10+Math.sin(a)*r);
  add(new THREE.CylinderGeometry(14,16,3,24), stone, 0,-2,10);
  add(new THREE.CylinderGeometry(3,3.8,66,16), bronze, 0,32,10);
  for (let k = 0; k < 14; k++) for (const twist of [-1,1])
    tube(Array.from({length: 17}, (_, i) => T(i*4, 4.6 - Math.sin(i/16*Math.PI)*.8, k/14*Math.PI*2 + twist*i*.2)), .16, concrete);
  add(new THREE.CylinderGeometry(7,4.2,7,16), concrete, 0,67.5,10);
  add(new THREE.CylinderGeometry(6.2,6.2,2,16), warm, 0,72,10);
  for (let k = 0; k < 16; k++) { const a = k/16*Math.PI*2; tube([T(64,4,a), T(69,6.5,a), T(76,8.5,a)], .35, concrete); }
  add(new THREE.CylinderGeometry(3,5.5,4,16), concrete, 0,75,10);
  add(new THREE.CylinderGeometry(.2,.7,18,8), teal, 0,86,10);
  for (const y of [1,64,73.2]) add(new THREE.TorusGeometry(y > 60 ? 6.6 : 5, .25, 6, 32).rotateX(Math.PI/2), amber, 0,y,10);

  // Bridges: south is a lit steel arch, north is stone with lantern pylons and lion statues
  for (const north of [false, true]) {
    const span = pts.map((p, i) => ({ p, t: tan[i] })).filter(({p}) => Math.abs(p.x) <= RIVER && (p.z > 0) === north)
      .sort((a, b) => a.p.x - b.p.x);
    const at = (j: number, off: number, y: number) => {
      const { p, t } = span[j]; return new THREE.Vector3(p.x + t.z*off, y, p.z - t.x*off);
    };
    const angle = (j: number) => Math.atan2(span[j].t.x, span[j].t.z);
    span.forEach((_, j) => {
      const c = at(j,0,0);
      box(g, north ? stone : steel, HALF*2+2.4, .9, 2.4, c.x, -.7, c.z, angle(j));
      if (j % 7 === 3) box(g, stone, HALF*2, 3.4, 2, c.x, -2.6, c.z, angle(j));
    });
    for (const s of [-1,1]) {
      const off = s*(HALF+1.5), n = span.length-1;
      const rail = span.map((_, j) => at(j, off, 1.5));
      tube(rail, .12, north ? bronze : amber);
      const arch = span.map((_, j) => at(j, off, north ? -3.2 + Math.abs(Math.sin(j/n*Math.PI*3))*2.5 : .3 + Math.sin(j/n*Math.PI)*12));
      tube(arch, north ? .5 : .45, north ? stone : steel);
      if (!north) {
        tube(arch.map(v => v.clone().setY(v.y+.55)), .1, amber);
        for (let j = 3; j < n; j += 3) box(g, steel, .14, arch[j].y, .14, arch[j].x, arch[j].y/2, arch[j].z);
      } else for (const j of [0, n]) {
        const b = at(j, s*(HALF+2.2), 0), a = angle(j);
        box(g, stone, 2.4,4,4, b.x,2,b.z, a); box(g, amber, 2.5,.15,4.1, b.x,3.8,b.z, a);
        // seated lion: haunches, chest, head with mane, paws
        const part = (w: number, h: number, d: number, y: number, fwd: number) =>
          box(g, concrete, w,h,d, b.x + Math.sin(a)*fwd, y, b.z + Math.cos(a)*fwd, a);
        const f = j === 0 ? -1 : 1;
        part(1.5,1.2,2, 4.6, -.5*f); part(1.2,2,1, 5, .6*f); part(1.5,1.4,1.1, 6.4, .7*f);
        part(.8,.8,.6, 6.3, 1.4*f); part(1.3,.35,1, 4.2, 1.4*f);
      }
    }
  }

  // Giza on the western horizon (no fog, so the silhouettes stay readable)
  const sand = new THREE.MeshStandardMaterial({ roughness: .95, color: 0x9a7444, emissive: 0x2a1a0c, flatShading: true, fog: false });
  const seam = new THREE.MeshBasicMaterial({ color: 0x3b2a18, fog: false });
  box(g, mat(0x3a2c1c), 220,4,460, -360,-2.15,0);
  for (const [x,z,r] of [[-310,-75,75],[-335,35,62],[-300,115,40]]) {
    const h = r*.9;
    add(new THREE.ConeGeometry(r,h,4).rotateY(Math.PI/4), sand, x, h/2, z);
    for (let y = 4; y < h-4; y += 4) {
      const w = r*Math.SQRT2*(1-y/h) + .4; box(g, seam, w,.25,w, x,y,z);
    }
    add(new THREE.ConeGeometry(r*.08,h*.08,4).rotateY(Math.PI/4), new THREE.MeshBasicMaterial({ color: 0xffd58a, fog: false }), x, h*.965, z);
  }
}
