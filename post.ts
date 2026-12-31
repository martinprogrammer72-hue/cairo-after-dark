import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const Cinema = {
  uniforms: { tDiffuse: { value: null }, amount: { value: 0 }, focus: { value: new THREE.Vector2(.5, .35) } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float amount; uniform vec2 focus; varying vec2 vUv;
    void main() {
      // radial motion blur: grows toward the edges, leaves the car sharp
      vec2 dir = vUv - vec2(0.5, 0.55);
      float mask = smoothstep(0.1, 0.45, length((vUv - focus) * vec2(1.0, 1.3)));
      vec3 c = vec3(0.0);
      for (int i = 0; i < 10; i++) c += texture2D(tDiffuse, vUv - dir * (float(i) / 9.0) * amount * mask).rgb;
      c /= 10.0;
      // grade: teal shadows, amber highlights, a little contrast and saturation
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c += vec3(-0.018, 0.012, 0.03) * (1.0 - smoothstep(0.0, 0.5, l));
      c *= mix(vec3(1.0), vec3(1.09, 1.0, 0.89), smoothstep(0.35, 0.9, l));
      c = mix(vec3(l), c, 1.12);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.25);
      c *= 1.0 - 0.45 * smoothstep(0.35, 0.8, length(vUv - 0.5)); // vignette
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function buildPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const grade = new ShaderPass(Cinema);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .5, .55, .82); // soft glow around lights
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(grade);
  const focus = new THREE.Vector3();
  return {
    setBloom(strength: number, threshold: number) { bloom.strength = strength; bloom.threshold = threshold; },
    resize() { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); },
    render(speed: number, car: THREE.Vector3) {
      grade.uniforms.amount.value = .055 * THREE.MathUtils.smoothstep(speed, 12, 50);
      focus.copy(car).setY(.9).project(camera);
      grade.uniforms.focus.value.set(focus.x*.5 + .5, focus.y*.5 + .5);
      composer.render();
    },
  };
}
