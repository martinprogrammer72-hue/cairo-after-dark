import * as THREE from 'three';
import './style.css';
import { HALF, N, pts, tan, nearest, inTunnel } from './track';
import { buildWorld, box, mat } from './world';
import { buildCar } from './car';
import { buildLamps } from './lamps';
import { buildWeather } from './weather';
import { buildPost } from './post';
import { buildDecor } from './decor';
import { buildCrowd } from './crowd';
import { buildCarLights } from './carlights';
import { createSound } from './sound';
import { buildTheme, enableShadows, roadShadows } from './theme';
import { buildStreet } from './street';
import { buildWetRoad } from './wet';
import { buildCarReflections } from './reflections';
import { buildSky, HORIZON, MOON } from './sky';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const sky = buildSky(); scene.add(sky);
scene.fog = new THREE.Fog(HORIZON, 50, 430);
const camera = new THREE.PerspectiveCamera(65, 1, .1, 900);
const moon = new THREE.DirectionalLight(0xbfd0ff, 1.4); moon.position.copy(MOON).setY(.9);
const hemi = new THREE.HemisphereLight(0x8890d0, 0x30201a, 1.8);
scene.add(hemi, moon);
buildWorld(scene);
const lamps = buildLamps(scene);
buildStreet(scene);
buildDecor(scene);
const moveCrowd = buildCrowd(scene);
const wetRoad = buildWetRoad(scene);
// a small stand-in city (night sky plus glowing panels) gives metal and glass something to reflect
const env = new THREE.Scene(); env.background = new THREE.Color(HORIZON);
[0xffb347, 0x9fd8ff, 0x3ee6c8, 0xffe0a3, 0x9fd8ff, 0xffb347].forEach((color, i) => {
  const a = i/6*Math.PI*2;
  box(env, mat(color, true), 3, 2 + (i%3)*2, 3, Math.cos(a)*14, 2, Math.sin(a)*14);
});
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(env, .04).texture;
pmrem.dispose();
const car = buildCar(); scene.add(car.group);
const weather = buildWeather(scene);
const headlights = buildCarLights(); scene.add(headlights.rig);
const reflectCity = buildCarReflections(renderer, scene, car.group, [wetRoad, ...weather.objects]);
const post = buildPost(renderer, scene, camera);
enableShadows(scene); roadShadows(scene, wetRoad);
const theme = buildTheme(renderer, scene, moon, hemi, sky, [lamps.setLevel, headlights.setLevel]);
let performanceMode = false;
const setPerformance = () => {
  performanceMode = !performanceMode;
  renderer.setPixelRatio(Math.min(devicePixelRatio, performanceMode ? 0.85 : 1.5));
  renderer.shadowMap.enabled = !performanceMode;
  scene.traverse(o => {
    const m = o as THREE.Mesh;
    if (m.isMesh) { m.castShadow = !performanceMode; m.receiveShadow = !performanceMode; }
  });
  post.setBloom(performanceMode ? .12 : (theme.golden ? .28 : .5), performanceMode ? .55 : (theme.golden ? 1.1 : .82));
  const button = document.querySelector('#performance')!;
  button.textContent = performanceMode ? 'Performance: ON' : 'Performance: OFF';
  button.classList.toggle('active', performanceMode);
};
document.querySelector('#performance')!.addEventListener('click', setPerformance);
const setMode = () => {
  theme.apply(); post.setBloom(theme.golden ? .28 : .5, theme.golden ? 1.1 : .82);
  document.querySelector('#mode')!.textContent = theme.golden ? 'Night (T)' : 'Golden hour (T)';
};
const toggleMode = () => { theme.golden = !theme.golden; setMode(); };
document.querySelector('#mode')!.addEventListener('click', e => { toggleMode(); (e.target as HTMLElement).blur(); });
addEventListener('keydown', e => { if (e.code === 'KeyT') toggleMode(); });
// browsers only allow audio after the player touches a key or the screen
let audio: AudioContext | undefined, sound: ReturnType<typeof createSound> | undefined;
const startSound = () => { if (!audio) { audio = new AudioContext(); sound = createSound(audio); } if (audio.state === 'suspended') audio.resume(); };
addEventListener('keydown', startSound); addEventListener('pointerdown', startSound); addEventListener('pointerup', startSound);
document.addEventListener('visibilitychange', () => { if (document.hidden) audio?.suspend(); else audio?.resume(); });
const toggleSound = () => { startSound(); document.querySelector('#mute')!.textContent = sound!.toggle() ? 'Sound off (M)' : 'Sound on (M)'; };
document.querySelector('#mute')!.addEventListener('click', e => { toggleSound(); (e.target as HTMLElement).blur(); });
addEventListener('keydown', e => { if (e.code === 'KeyM') toggleSound(); });
const resize = () => { renderer.setSize(innerWidth, innerHeight); post.resize(); camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize(); setMode();

const keys = { gas: false, brake: false, left: false, right: false, drift: false };
type Key = keyof typeof keys;
const map: Record<string, Key> = { KeyW:'gas', ArrowUp:'gas', KeyS:'brake', ArrowDown:'brake', KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right', Space:'drift' };
addEventListener('keydown', e => { if (map[e.code]) { keys[map[e.code]] = true; e.preventDefault(); } if (e.code === 'KeyR') reset(); });
addEventListener('keyup', e => { if (map[e.code]) keys[map[e.code]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k as Key] = false; });
document.querySelectorAll<HTMLButtonElement>('button[data-k]').forEach(b => {
  const k = b.dataset.k as Key;
  b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); keys[k] = true; });
  for (const n of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(n, () => keys[k] = false);
});

const CPS = 8;
const gate = new THREE.Group(); scene.add(gate);
for (const x of [-HALF,HALF]) box(gate, mat(0x3ee6c8,true), .35,5,.35, x,2.5,0);
const state = { x: 0, z: 0, heading: 0, vx: 0, vz: 0, speed: 0, next: 1, lap: 1, time: 0, last: 0, best: 0, started: false, index: 0 };
function placeAt(i: number) {
  Object.assign(state, { x: pts[i].x, z: pts[i].z, heading: Math.atan2(tan[i].x, tan[i].z), vx: 0, vz: 0, speed: 0, index: i });
}
// R returns to the last checkpoint passed; the timer keeps running
function reset() { placeAt(((state.next + CPS - 1) % CPS) * (N/CPS)); }
placeAt(0);

function step(dt: number) {
  const s = state;
  if (keys.gas) s.started = true;
  let fx = Math.sin(s.heading), fz = Math.cos(s.heading);
  let fwd = s.vx*fx + s.vz*fz, lat = s.vx*fz - s.vz*fx;
  if (keys.gas) fwd += 24*dt;
  if (keys.brake) fwd -= (fwd > 0 ? 45 : 12)*dt;
  fwd *= Math.exp(-(keys.gas ? .45 : .7)*dt);
  fwd = THREE.MathUtils.clamp(fwd, -12, 55);
  lat *= Math.exp(-(keys.drift ? 1.3 : 8)*dt);
  const turn = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
  const authority = Math.min(Math.abs(fwd)/12, 1) / (1 + Math.abs(fwd)/90);
  s.vx = fx*fwd + fz*lat; s.vz = fz*fwd - fx*lat;
  s.heading += turn*(keys.drift ? 2.8 : 2)*authority*Math.sign(fwd)*dt;
  s.x += s.vx*dt; s.z += s.vz*dt;

  const n = nearest(s.x, s.z), limit = HALF - 1.2; s.index = n.i;
  if (n.d > limit) { // wall: push back, keep the speed that runs along it
    const p = pts[n.i], nx = (s.x-p.x)/n.d, nz = (s.z-p.z)/n.d;
    s.x = p.x + nx*limit; s.z = p.z + nz*limit;
    const out = s.vx*nx + s.vz*nz;
    if (out > 0) { s.vx -= nx*out; s.vz -= nz*out; s.vx *= .985; s.vz *= .985; }
  }
  s.speed = Math.hypot(s.vx, s.vz);
  if (s.started) s.time += dt;

  const target = (s.next % CPS) * (N/CPS), off = (n.i - target + N) % N;
  if (off < 12) {
    if (s.next === CPS) { s.last = s.time; s.best = s.best ? Math.min(s.best, s.time) : s.time; s.time = 0; s.lap++; s.next = 1; }
    else s.next++;
  }
}

const fmt = (t: number) => `${Math.floor(t/60)}:${(t%60).toFixed(2).padStart(5,'0')}`;
const $ = (q: string) => document.querySelector(q)!;
const want = new THREE.Vector3(), look = new THREE.Vector3();
let prev = performance.now(), acc = 0, first = true;
renderer.setAnimationLoop(now => {
  const frame = Math.min((now-prev)/1000, .25); acc += frame; prev = now;
  while (acc >= 1/60) { step(1/60); acc -= 1/60; }
  const s = state, fx = Math.sin(s.heading), fz = Math.cos(s.heading);
  car.group.position.set(s.x, 0, s.z); car.group.rotation.y = s.heading;
  car.update(s.vx*fx + s.vz*fz, Number(keys.left) - Number(keys.right), keys.brake, frame);
  want.set(s.x - fx*7.6, 3.1, s.z - fz*7.6);
  if (first) { camera.position.copy(want); first = false; } else camera.position.lerp(want, 1 - Math.exp(-8*frame));
  camera.lookAt(look.set(s.x + fx*7, 1.8, s.z + fz*7));
  const g = (s.next % CPS) * (N/CPS);
  gate.position.copy(pts[g]); gate.rotation.y = Math.atan2(tan[g].x, tan[g].z);
  $('#speed b').textContent = String(Math.round(s.speed*3.6));
  $('#time').textContent = fmt(s.time);
  $('#info').textContent = `Lap ${s.lap}, checkpoint ${s.next-1}/${CPS-1}` + (s.best ? `, last ${fmt(s.last)}, best ${fmt(s.best)}` : '');
  headlights.update(car.group, keys.brake);
  lamps.move(car.group.position);
  moveCrowd(car.group.position, frame);
  weather.update(camera.position, s, keys.drift, inTunnel(s.index), frame, !theme.golden);
  sky.position.copy(camera.position);
  reflectCity();
  sound?.update(s.speed, keys.gas, frame);
  if (!performanceMode) theme.follow(car.group.position); // skip shadow-map work in Performance Mode
  post.render(s.speed, car.group.position);
});
if (import.meta.env.DEV) Object.assign(window, { __game: { state, keys, pts, renderer } });
