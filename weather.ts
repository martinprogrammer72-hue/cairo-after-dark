import * as THREE from 'three';

const DROPS = 1600, SPRAY = 500, BOX = 60, TOP = 26;

export function buildWeather(scene: THREE.Scene) {
  // rain: streaks in a box that wraps around the camera
  const drops = Array.from({ length: DROPS }, () => new THREE.Vector3(Math.random()*BOX, Math.random()*TOP, Math.random()*BOX));
  const rainPos = new THREE.BufferAttribute(new Float32Array(DROPS*6), 3);
  const rainMat = new THREE.LineBasicMaterial({ color: 0xaac4ff, transparent: true, opacity: .12, depthWrite: false });
  const rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', rainPos), rainMat);

  // spray: a recycled pool of particles thrown up by the rear tyres
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!, grad = g.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'rgba(255,255,255,.8)'); grad.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0,0,64,64);
  const parts = Array.from({ length: SPRAY }, () => ({ p: new THREE.Vector3(0,-50,0), v: new THREE.Vector3(), life: 0 }));
  const sprayPos = new THREE.BufferAttribute(new Float32Array(SPRAY*3).fill(-50), 3);
  const spray = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', sprayPos),
    new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), color: 0xe6eeff, size: 1.8, transparent: true, opacity: .7, depthWrite: false }));
  rain.frustumCulled = spray.frustumCulled = false;
  scene.add(rain, spray);

  const wrap = (v: number, size: number) => ((v % size) + size) % size;
  let next = 0, owed = 0;
  return {
    objects: [rain, spray],
    update(cam: THREE.Vector3, s: { x: number; z: number; heading: number; vx: number; vz: number; speed: number }, drifting: boolean, sheltered: boolean, dt: number, rainy: boolean) {
      rainMat.opacity += ((sheltered || !rainy ? 0 : .12) - rainMat.opacity) * Math.min(1, dt*8);
      drops.forEach((d, i) => {
        d.y = wrap(d.y - 30*dt, TOP);
        const x = cam.x + wrap(d.x - cam.x, BOX) - BOX/2, z = cam.z + wrap(d.z - cam.z, BOX) - BOX/2;
        rainPos.setXYZ(i*2, x, d.y, z);
        rainPos.setXYZ(i*2+1, x - s.vx*.025, d.y + 1, z - s.vz*.025); // streaks lean as you speed up
      });
      rainPos.needsUpdate = true;

      const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
      if (s.speed > 4 && !sheltered) owed += s.speed * (drifting ? 14 : 6) * dt;
      for (; owed >= 1; owed--) {
        const q = parts[next = (next+1) % SPRAY], side = next % 2 ? 1 : -1;
        q.p.set(s.x - fx*1.9 + fz*side, .15, s.z - fz*1.9 - fx*side);
        q.v.set(s.vx*.55 + (Math.random()-.5)*4, 1 + Math.random()*(drifting ? 4 : 2.5), s.vz*.55 + (Math.random()-.5)*4);
        q.life = .3 + Math.random()*.35;
      }
      parts.forEach((q, i) => {
        q.life -= dt; q.v.y -= 9*dt; q.p.addScaledVector(q.v, dt);
        sprayPos.setXYZ(i, q.p.x, q.life > 0 ? q.p.y : -50, q.p.z);
      });
      sprayPos.needsUpdate = true;
    },
  };
}
