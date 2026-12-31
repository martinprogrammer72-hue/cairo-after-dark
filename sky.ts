import * as THREE from 'three';

export const HORIZON = 0x2b2a38;
export const MOON = new THREE.Vector3(.85,.23,.47).normalize();

// Sky dome, stars and moon; the group follows the camera so it never gets closer
export function buildSky() {
  const sky = new THREE.Group();
  const dome = new THREE.SphereGeometry(700, 32, 24), p = dome.attributes.position;
  const low = new THREE.Color(HORIZON), high = new THREE.Color(0x0d0e18), c = new THREE.Color();
  const colors: number[] = [];
  for (let i = 0; i < p.count; i++) {
    c.copy(low).lerp(high, Math.pow(Math.max(0, p.getY(i)/700), .55));
    colors.push(c.r, c.g, c.b);
  }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  sky.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));

  let seed = 5; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
  const stars: number[] = [];
  for (let i = 0; i < 700; i++) {
    const a = rnd()*Math.PI*2, y = .08 + rnd()*.92, r = Math.sqrt(1-y*y);
    stars.push(Math.cos(a)*r*680, y*680, Math.sin(a)*r*680);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  sky.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .8 })));

  // moon with soft halo, drawn on a canvas
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d')!;
  const halo = g.createRadialGradient(128,128,30,128,128,128);
  halo.addColorStop(0,'rgba(200,215,255,.45)'); halo.addColorStop(1,'rgba(200,215,255,0)');
  g.fillStyle = halo; g.fillRect(0,0,256,256);
  g.fillStyle = '#f4f1dc'; g.beginPath(); g.arc(128,128,38,0,7); g.fill();
  g.fillStyle = 'rgba(150,150,170,.3)';
  for (const [x,y,r] of [[115,115,9],[140,135,12],[122,145,5],[142,108,6]]) { g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map, fog: false, depthWrite: false }));
  moon.position.copy(MOON).multiplyScalar(650); moon.scale.setScalar(150); sky.add(moon);
  return sky;
}
