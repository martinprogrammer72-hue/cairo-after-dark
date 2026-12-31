import * as THREE from 'three';
import { HORIZON, MOON } from './sky';

export const SUN = new THREE.Vector3(.75,.34,-.56).normalize();

// HDR sunset sky generated in code: the sun is far brighter than 1, so it lights and reflects like a real one
function sunsetSky() {
  const W = 1024, H = 512, data = new Uint16Array(W*H*4), half = THREE.DataUtils.toHalfFloat;
  const hash = (x: number, y: number) => { const v = Math.sin(x*127.1 + y*311.7)*43758.5453; return v - Math.floor(v); };
  const noise = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x-i, v = y-j, s = u*u*(3-2*u), t = v*v*(3-2*v);
    return (hash(i,j)*(1-s) + hash(i+1,j)*s)*(1-t) + (hash(i,j+1)*(1-s) + hash(i+1,j+1)*s)*t;
  };
  const stops: [number, number[]][] = [[-1,[.09,.05,.05]],[-.02,[.45,.22,.13]],[.02,[1.1,.5,.17]],[.16,[.85,.42,.3]],[.4,[.3,.27,.45]],[1,[.06,.11,.3]]];
  const d = new THREE.Vector3();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const el = ((y+.5)/H - .5)*Math.PI, az = ((x+.5)/W - .5)*Math.PI*2;
    d.set(Math.cos(el)*Math.cos(az), Math.sin(el), Math.cos(el)*Math.sin(az));
    let k = 1; while (k < stops.length-1 && d.y > stops[k][0]) k++;
    const [a, ca] = stops[k-1], [b, cb] = stops[k], f = THREE.MathUtils.clamp((d.y-a)/(b-a), 0, 1);
    const c = ca.map((v, n) => v + (cb[n]-v)*f);
    const s = Math.max(0, d.dot(SUN));
    // thin clouds, gilded on the sun side
    const band = THREE.MathUtils.smoothstep(d.y, .04, .14) * (1 - THREE.MathUtils.smoothstep(d.y, .3, .55));
    const px = d.x/(d.y+.12), pz = d.z/(d.y+.12);
    const cloud = band * THREE.MathUtils.smoothstep(noise(px*1.3, pz*3.5)*.65 + noise(px*4, pz*11)*.35, .52, .8);
    const lit = [.55 + s*.9, .24 + s*.45, .22 + s*.12];
    const sun = s > .9996 ? 1 : 0, halo = Math.pow(s, 300)*1.6, glow = Math.pow(s, 10)*.4;
    const out = c.map((v, n) => v + (lit[n]-v)*cloud*.8 + sun*[14,9,4][n] + halo*[1,.6,.25][n] + glow*[1,.45,.12][n]);
    data.set([half(out[0]), half(out[1]), half(out[2]), half(1)], (y*W+x)*4);
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export function buildTheme(renderer: THREE.WebGLRenderer, scene: THREE.Scene, sun: THREE.DirectionalLight,
  hemi: THREE.HemisphereLight, nightSky: THREE.Object3D, levels: ((k: number) => void)[]) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // once per frame, not again for every reflection pass
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06;
  Object.assign(sun.shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, near: 1, far: 420 });
  sun.shadow.camera.updateProjectionMatrix(); scene.add(sun.target);

  const sky = sunsetSky(), pmrem = new THREE.PMREMGenerator(renderer);
  const dayEnv = pmrem.fromEquirectangular(sky).texture, nightEnv = scene.environment;
  const dir = new THREE.Vector3();
  const theme = {
    golden: true,
    apply() {
      const g = theme.golden;
      scene.background = g ? sky : null; scene.environment = g ? dayEnv : nightEnv; nightSky.visible = !g;
      (scene.fog as THREE.Fog).color.set(g ? 0xc98a62 : HORIZON);
      Object.assign(scene.fog as THREE.Fog, { near: g ? 90 : 50, far: g ? 620 : 430 });
      renderer.toneMapping = g ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
      sun.color.set(g ? 0xffa24f : 0xbfd0ff); sun.intensity = g ? 4.2 : 1.4;
      dir.copy(g ? SUN : MOON); if (!g) dir.setY(.9).normalize();
      hemi.color.set(g ? 0xaab4ff : 0x8890d0); hemi.groundColor.set(g ? 0x8a5030 : 0x30201a); hemi.intensity = g ? 1 : 1.8;
      levels.forEach(set => set(g ? .2 : 1));
    },
    // the shadow box travels with the car
    follow(target: THREE.Vector3) {
      sun.target.position.copy(target); sun.position.copy(target).addScaledVector(dir, 180);
      renderer.shadowMap.needsUpdate = true;
    },
  };
  return theme;
}

export function enableShadows(scene: THREE.Scene) {
  scene.traverse(o => {
    const m = o as THREE.Mesh;
    if (m.isMesh && (m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) m.castShadow = m.receiveShadow = true;
  });
}

// The wet layer can't receive shadows itself, so a shadow-only copy of the road sits on top of it
export function roadShadows(scene: THREE.Scene, road: THREE.Mesh) {
  // the reflector geometry has no normals, and shadow lookup needs them (local +z is world up)
  const geo = road.geometry.clone(), n = geo.attributes.position.count;
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n*3 }, (_, i) => i%3 === 2 ? 1 : 0), 3));
  const m = new THREE.Mesh(geo, new THREE.ShadowMaterial({ opacity: .45, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.copy(road.rotation); m.position.y = .022; m.renderOrder = -.5; m.receiveShadow = true; scene.add(m);
}
