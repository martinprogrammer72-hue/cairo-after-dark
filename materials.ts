import * as THREE from 'three';

let seed = 3; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
function canvasTexture(draw: (g: CanvasRenderingContext2D) => void, color = false) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const speckle = (g: CanvasRenderingContext2D, n: number, lo: number, hi: number) => {
  for (let i = 0; i < n; i++) { const v = Math.floor(lo + rnd()*(hi-lo)); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd()*256, rnd()*256, 2, 2); }
};
// staggered masonry with mortar lines
const blocks = canvasTexture(g => {
  g.fillStyle = '#888'; g.fillRect(0,0,256,256);
  for (let row = 0; row < 8; row++) for (let col = -1; col < 4; col++) {
    const v = Math.floor(205 + rnd()*50); g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(col*64 + (row%2)*32 + 2, row*32 + 2, 60, 28);
  }
  speckle(g, 1800, 150, 240);
}, true);
const grain = canvasTexture(g => { g.fillStyle = '#808080'; g.fillRect(0,0,256,256); speckle(g, 9000, 40, 220); });

// Sobel filter: turn a height canvas into a tangent-space normal map
function normalMap(height: THREE.CanvasTexture, strength: number) {
  const src = (height.image as HTMLCanvasElement).getContext('2d')!.getImageData(0,0,256,256).data;
  const h = (x: number, y: number) => src[(((y+256)%256)*256 + (x+256)%256)*4] / 255;
  return canvasTexture(g => {
    const img = g.createImageData(256,256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const nx = (h(x-1,y) - h(x+1,y))*strength, ny = (h(x,y+1) - h(x,y-1))*strength, l = Math.hypot(nx,ny,1);
      img.data.set([(nx/l*.5+.5)*255, (ny/l*.5+.5)*255, (1/l*.5+.5)*255, 255], (y*256+x)*4);
    }
    g.putImageData(img,0,0);
  });
}
const blockNormal = normalMap(blocks, 3), grainNormal = normalMap(grain, 1.4);

type Kind = 'plain' | 'metal' | 'glass' | 'masonry' | 'concrete' | 'asphalt';
export function pbr(color: number, kind: Kind = 'plain') {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .75, metalness: 0 });
  if (kind === 'metal') { m.metalness = .9; m.roughness = .35; }
  if (kind === 'glass') { m.metalness = .7; m.roughness = .18; }
  if (kind === 'masonry') { m.map = blocks; m.normalMap = blockNormal; m.roughness = .92; m.userData.tile = 5; }
  if (kind === 'concrete') { m.normalMap = grainNormal; m.normalScale.set(.5,.5); m.userData.tile = 4; }
  if (kind === 'asphalt') { m.normalMap = grainNormal; m.roughnessMap = grain; m.roughness = .9; m.userData.tile = 6; }
  return m;
}

// Texture coordinates from world position, so stretched boxes keep the same brick size
export function worldUVs(geo: THREE.BufferGeometry, tile: number) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const flat = ay > ax && ay > az;
    uv.setXY(i, (flat || az > ax ? p.getX(i) : p.getZ(i)) / tile, (flat ? p.getZ(i) : p.getY(i)) / tile);
  }
}
