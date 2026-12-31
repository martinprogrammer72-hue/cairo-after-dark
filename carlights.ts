import * as THREE from 'three';

function gradient(stops: [number,string][], radial: boolean) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d')!, r = radial ? g.createRadialGradient(64,64,0,64,64,64) : g.createLinearGradient(0,0,0,128);
  for (const [at, c] of stops) r.addColorStop(at, c);
  g.fillStyle = r; g.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(cv);
}

// The light the car throws. It lives outside the car group, so hiding the car for
// reflection capture doesn't change the scene's light count.
export function buildCarLights() {
  const rig = new THREE.Group();
  const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false };
  const soft = gradient([[0,'rgba(255,255,255,1)'],[.5,'rgba(255,255,255,.4)'],[1,'rgba(255,255,255,0)']], true);
  // cone texture: bright at the lamp (top), gone at the far end
  const fade = gradient([[0,'rgba(255,255,255,1)'],[1,'rgba(255,255,255,0)']], false);
  const beam = new THREE.MeshBasicMaterial({ ...glow, map: fade, color: 0xbcd4ff, opacity: .09, side: THREE.DoubleSide });
  const cone = new THREE.ConeGeometry(1.5, 11, 24, 1, true).translate(0,-5.5,0).rotateX(-Math.PI/2);

  for (const s of [-1,1]) {
    const spot = new THREE.SpotLight(0xdbe8ff, 260, 55, .42, .6, 1.4);
    spot.position.set(s*.55,.8,2.4); spot.target.position.set(s*1.1,0,16);
    const shaft = new THREE.Mesh(cone, beam); shaft.position.set(s*.55,.76,2.5); shaft.rotation.x = .045; shaft.scale.y = .45;
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ ...glow, map: soft, color: 0xcfe0ff }));
    flare.position.set(s*.55,.76,2.56); flare.scale.setScalar(.8);
    rig.add(spot, spot.target, shaft, flare);
  }
  const pool = (color: number, w: number, l: number, z: number, opacity: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w,l).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({ ...glow, map: soft, color, opacity }));
    m.position.set(0,.09,z); rig.add(m); return m;
  };
  pool(0xbcd4ff, 8, 17, 10.5, .28);
  const red = pool(0xff1a2a, 4, 4.5, -3.6, .35);
  const tail = new THREE.PointLight(0xff2030, 6, 9, 1.6); tail.position.set(0,.9,-2.9); rig.add(tail);

  const base = new Map<THREE.Material, number>();
  rig.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) base.set(m, m.opacity); });
  let level = 1;

  return {
    rig,
    setLevel(k: number) {
      level = k; base.forEach((opacity, m) => m.opacity = opacity*k);
      rig.children.forEach(o => { if (o instanceof THREE.SpotLight) o.intensity = 260*k; });
    },
    update(car: THREE.Object3D, braking: boolean) {
      rig.position.copy(car.position); rig.rotation.copy(car.rotation);
      tail.intensity = braking ? 22 : 6;
      (red.material as THREE.MeshBasicMaterial).opacity = (braking ? .75 : .35) * level;
    },
  };
}
