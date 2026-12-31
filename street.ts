import * as THREE from 'three';
import '@fontsource/cairo/900.css';
import { HALF, N, RIVER, pts, tan, inTunnel, nearest } from './track';
import { box, mat, merge } from './world';

const SHOPS: [string, string][] = [['كشري','#ffb347'],['فول وطعمية','#7dff8a'],['قهوة النيل','#3ee6c8'],['عصير قصب','#c6ff4d'],
  ['صيدلية','#4dffb0'],['مكتبة','#8ecbff'],['حلواني','#ff7ab8'],['ترزي','#ffe066'],['كبابجي','#ff6a4d'],['موبايلات','#b69cff'],['فطير مشلتت','#ffd08a'],['آيس كريم','#7fe9ff']];

function sign(text: string, color: string) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 144;
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const draw = () => {
    const g = cv.getContext('2d')!;
    g.fillStyle = '#12101f'; g.fillRect(0,0,512,144);
    g.strokeStyle = color; g.lineWidth = 8; g.strokeRect(8,8,496,128);
    g.font = '900 78px Cairo, Tahoma, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.shadowColor = color; g.shadowBlur = 18; g.fillStyle = color; g.fillText(text, 256, 74, 460);
    map.needsUpdate = true;
  };
  draw(); document.fonts.load('900 78px Cairo', text).then(draw);
  return new THREE.MeshBasicMaterial({ map });
}

export function buildStreet(scene: THREE.Scene) {
  const g = new THREE.Group();
  const walls = [0x7a5a40, 0x5d4a63, 0x46586a].map(c => mat(c)), door = mat(0xffcf80, true), awning = [mat(0xb8323f), mat(0x1f8a7a)];
  const trunk = mat(0x6b5138), ring = mat(0x4a3626);
  const leaf = new THREE.MeshStandardMaterial({ roughness: .7, color: 0x2f8a55, emissive: 0x0c2a1c });
  const signs = SHOPS.map(([t,c]) => sign(t,c)), plane = new THREE.PlaneGeometry(4.6, 1.3);
  const trunkGeo = new THREE.CylinderGeometry(.18,.3,1,7), leafGeo = new THREE.ConeGeometry(.55,1,4).scale(1,1,.15).translate(0,.5,0);
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, p: THREE.Vector3) => {
    const mesh = new THREE.Mesh(geo, m); mesh.position.copy(p); g.add(mesh); return mesh;
  };
  const up = new THREE.Vector3(0,1,0);
  const frond = (from: THREE.Vector3, to: THREE.Vector3, width: number) => {
    const d = to.clone().sub(from), f = add(leafGeo, leaf, from);
    f.quaternion.setFromUnitVectors(up, d.clone().normalize()); f.scale.set(width, d.length(), width);
  };
  function palm(x: number, z: number, h: number) {
    for (let k = 0; k < 5; k++) {
      const y = h/5*(k+.5), t = add(trunkGeo, k%2 ? trunk : ring, new THREE.Vector3(x,y,z)); t.scale.set(1 - k*.07, h/5, 1 - k*.07);
    }
    const top = new THREE.Vector3(x,h,z);
    for (let k = 0; k < 9; k++) {
      const a = k/9*Math.PI*2, at = (r: number, y: number) => new THREE.Vector3(x + Math.cos(a)*r, h+y, z + Math.sin(a)*r);
      frond(top, at(1.7, .9), 1); frond(at(1.6, .87), at(3.4, -.5), .8);
    }
  }

  let count = 0;
  for (let i = 0; i < N; i += 10) {
    if (inTunnel(i)) continue;
    const p = pts[i], t = tan[i];
    for (const s of [-1,1]) {
      const nx = t.z*s, nz = -t.x*s;
      const at = (off: number, y: number) => new THREE.Vector3(p.x + nx*off, y, p.z + nz*off);
      const c = at(HALF+3, 0);
      if (Math.abs(c.x) < RIVER+6 || nearest(c.x, c.z).d < HALF+2.5) continue;
      const shop = i%20 === 0 && (i%40 === 0) === (s > 0);
      if (!shop) { if (i%20 === 10) palm(c.x, c.z, 6 + (i%30)/10); continue; }
      const a = Math.atan2(t.x, t.z), k = count++;
      box(g, walls[k%3], 2.4,5.4,6.4, c.x,2.7,c.z, a);
      const front = at(HALF+1.75, 1.4); box(g, door, .08,2.6,3.6, front.x,front.y,front.z, a);
      const shade = at(HALF+1.3, 3); box(g, awning[k%2], 1.2,.15,4.6, shade.x,shade.y,shade.z, a);
      // angle the sign toward oncoming drivers
      const board = add(plane, signs[k % signs.length], at(HALF+1.1, 4.1));
      board.rotation.y = Math.atan2(-nx - t.x*.3, -nz - t.z*.3);
    }
  }
  merge(g, scene);
}
