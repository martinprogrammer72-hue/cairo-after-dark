import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { HALF, N, pts, tan } from './track';

const shader = {
  name: 'WetRoad',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: `
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vPos; varying float vDist;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0); vPos = position.xy;
      vec4 mv = modelViewMatrix * vec4(position, 1.0); vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; varying vec4 vUv; varying vec2 vPos; varying float vDist;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
    }
    void main() {
      float puddle = smoothstep(0.45, 0.7, noise(vPos * 0.11));
      vec2 uv = vUv.xy / vUv.w;
      uv.x += (noise(vPos * 1.7) - 0.5) * mix(0.005, 0.001, puddle); // rough asphalt ripples
      float blur = mix(0.022, 0.005, puddle);                        // streaks; puddles stay sharp
      vec3 c = vec3(0.0);
      for (int k = -4; k <= 4; k++) c += texture2D(tDiffuse, uv + vec2(0.0, float(k) * blur)).rgb;
      float alpha = mix(0.48, 0.78, puddle) * (1.0 - smoothstep(120.0, 300.0, vDist));
      gl_FragColor = vec4(c / 9.0 * 1.25, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function buildWetRoad(scene: THREE.Scene) {
  const verts: number[] = [], index: number[] = [];
  for (let i = 0; i < N; i++) {
    const p = pts[i], t = tan[i];
    for (const s of [-1, 1]) verts.push(p.x + t.z*HALF*s, -(p.z - t.x*HALF*s), 0);
    const a = i*2, b = ((i+1) % N)*2;
    index.push(a, a+1, b, a+1, b+1, b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setIndex(index);
  const size = matchMedia('(pointer: coarse)').matches ? 384 : 768;
  const road = new Reflector(geo, { textureWidth: size, textureHeight: size, shader, multisample: 0 });
  road.rotation.x = -Math.PI/2; road.position.y = .012;
  const m = road.material as THREE.ShaderMaterial;
  m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide;
  road.renderOrder = -1; // draw first, so rain, spray and glows sit on top of the water
  scene.add(road);
  return road;
}
