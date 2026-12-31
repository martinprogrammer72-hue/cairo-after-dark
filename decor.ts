import * as THREE from 'three';
import { HALF, N, RIVER, pts, tan, inTunnel } from './track';
import { pbr } from './materials';

// Barriers with chevrons on the outside of bends, festoon lanterns, and gold-tipped obelisks
export function buildDecor(scene: THREE.Scene) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
  const g = cv.getContext('2d')!; g.fillStyle = '#14120f'; g.fillRect(0,0,128,64); g.fillStyle = '#ffc21f';
  for (const x of [0, 64]) { g.beginPath(); g.moveTo(x,0); g.lineTo(x+28,0); g.lineTo(x+56,32); g.lineTo(x+28,64); g.lineTo(x,64); g.lineTo(x+28,32); g.fill(); }
  const map = new THREE.CanvasTexture(cv); map.wrapS = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace;
  const chevron = new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .45, roughness: .5, side: THREE.DoubleSide });
  const concrete = pbr(0xb9b2a6); concrete.side = THREE.DoubleSide; concrete.roughness = .45;

  for (const s of [-1,1]) {
    const out = [0,1].map(() => ({ p: [] as number[], uv: [] as number[] }));
    let dist = 0;
    const v = (i: number, off: number, y: number) => [pts[i].x + tan[i].z*off*s, y, pts[i].z - tan[i].x*off*s];
    for (let i = 0; i < N; i++) {
      const j = (i+1) % N, len = pts[i].distanceTo(pts[j]);
      const bend = tan[(i+12)%N].z*tan[(i+N-12)%N].x - tan[(i+12)%N].x*tan[(i+N-12)%N].z;
      const strip = (o: { p: number[]; uv: number[] }, a: number[], b: number[]) => {
        const q = [v(i,a[0],a[1]), v(j,a[0],a[1]), v(i,b[0],b[1]), v(j,b[0],b[1])];
        const t = [[dist/3,0], [(dist+len)/3,0], [dist/3,1], [(dist+len)/3,1]];
        for (const k of [0,1,2,2,1,3]) { o.p.push(...q[k]); o.uv.push(...t[k]); }
      };
      strip(out[bend*s > .12 ? 1 : 0], [HALF,0], [HALF+.2,.85]);
      strip(out[0], [HALF+.2,.85], [HALF+.65,.85]);
      strip(out[0], [HALF+.65,.85], [HALF+.65,0]);
      dist += len;
    }
    out.forEach((o, k) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); geo.computeVertexNormals();
      scene.add(new THREE.Mesh(geo, k ? chevron : concrete));
    });
  }

  const colors = [0xffd27a, 0xffd27a, 0xff9a5c, 0xffe9a8, 0x6fd8d0].map(c => new THREE.Color(c));
  const lanterns: THREE.Vector3[] = [], wires: THREE.Vector3[] = [];
  for (let i = 8; i < N; i += 17) {
    const p = pts[i], t = tan[i];
    if (inTunnel(i) || inTunnel((i+8)%N) || Math.abs(p.x) < RIVER+4) continue;
    const at = (k: number) => new THREE.Vector3(p.x + t.z*(HALF+1)*k, 8.6 - (1-k*k)*1.6, p.z - t.x*(HALF+1)*k);
    for (let n = 0; n < 12; n++) wires.push(at(n/6-1), at((n+1)/6-1));
    for (let n = 1; n < 7; n++) lanterns.push(at(n/3.5-1).add(new THREE.Vector3(0,-.45,0)));
  }
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wires), new THREE.LineBasicMaterial({ color: 0x0d0b10 })));
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.28,10,8).scale(1,1.35,1), new THREE.MeshBasicMaterial(), lanterns.length);
  const m = new THREE.Matrix4();
  lanterns.forEach((l, i) => { bulbs.setMatrixAt(i, m.makeTranslation(l.x,l.y,l.z)); bulbs.setColorAt(i, colors[(i*7)%colors.length]); });
  scene.add(bulbs);

  const stone = pbr(0xc9a066); stone.emissive.set(0x4a3012);
  const gold = new THREE.MeshBasicMaterial({ color: 0xffd45a });
  for (const i of [40, 62, 250, 420, 445, 540]) for (const s of [-1,1]) {
    const p = pts[i], t = tan[i];
    if (inTunnel(i)) continue;
    const x = p.x + t.z*(HALF+1.3)*s, z = p.z - t.x*(HALF+1.3)*s;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.38,.65,11,4), stone); shaft.position.set(x,5.5,z);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(.54,1,4), gold); tip.position.set(x,11.5,z);
    scene.add(shaft, tip);
  }
}
