import * as THREE from 'three';
import { HALF, N, pts, tan, inTunnel } from './track';
import { box, mat } from './world';
import { pbr } from './materials';

function glowTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d')!, r = g.createRadialGradient(64,64,0,64,64,64);
  r.addColorStop(0,'rgba(255,255,255,1)'); r.addColorStop(.35,'rgba(255,255,255,.55)'); r.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(cv);
}

// Lamps alternate sides. Pools are painted light; only the four nearest lamps cast real light.
export function buildLamps(scene: THREE.Scene) {
  const posts = new THREE.Group(); scene.add(posts);
  const pole = pbr(0x555a72,'metal'), bulb = mat(0xffe2a8, true);
  const heads: THREE.Vector3[] = [], pools: THREE.Vector3[] = [];
  for (let i = 5; i < N; i += 10) {
    const p = pts[i], t = tan[i], a = Math.atan2(t.x,t.z), s = (i % 20 < 10) ? 1 : -1;
    const at = (off: number, y: number) => new THREE.Vector3(p.x + t.z*off*s, y, p.z - t.x*off*s);
    if (inTunnel(i)) { heads.push(new THREE.Vector3(p.x, 8, p.z)); pools.push(new THREE.Vector3(p.x, .07, p.z)); continue; }
    const base = at(HALF+1, 3.5), arm = at(HALF-.4, 7), head = at(HALF-1.8, 6.85);
    box(posts, pole, .25,7,.25, base.x,base.y,base.z, a);
    box(posts, pole, 2.8,.15,.15, arm.x,arm.y,arm.z, a);
    box(posts, bulb, .9,.25,.6, head.x,head.y,head.z, a);
    heads.push(head); pools.push(at(HALF-3, .07));
  }
  const map = glowTexture();
  const glow = { map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false };
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(15,15).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({ ...glow, color: 0xffa53d, opacity: .55 }), pools.length);
  const m = new THREE.Matrix4();
  pools.forEach((v, i) => pool.setMatrixAt(i, m.makeTranslation(v.x, v.y, v.z)));
  scene.add(pool);
  const halos = new THREE.Points(new THREE.BufferGeometry().setFromPoints(heads),
    new THREE.PointsMaterial({ ...glow, color: 0xffc46b, size: 4.5, opacity: .8 }));
  scene.add(halos);

  const lights = [0,1,2,3].map(() => { const l = new THREE.PointLight(0xffb057, 45, 26, 1.8); scene.add(l); return l; });
  const setLevel = (k: number) => {
    (pool.material as THREE.MeshBasicMaterial).opacity = .55*k; (halos.material as THREE.PointsMaterial).opacity = .8*k;
    lights.forEach(l => l.intensity = 45*k);
  };
  const move = (pos: THREE.Vector3) => {
    const near = [...heads].sort((a, b) => a.distanceToSquared(pos) - b.distanceToSquared(pos));
    lights.forEach((l, i) => l.position.copy(near[i]).setY(near[i].y - .6));
  };
  return { move, setLevel };
}
