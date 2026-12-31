import * as THREE from 'three';

// Live cube map around the car. One face per frame keeps the cost low.
export function buildCarReflections(renderer: THREE.WebGLRenderer, scene: THREE.Scene, car: THREE.Object3D, hide: THREE.Object3D[]) {
  const target = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
  const cube = new THREE.CubeCamera(.5, 900, target);
  let face = -1;
  car.traverse(o => {
    const m = (o as THREE.Mesh).material;
    if (m instanceof THREE.MeshStandardMaterial && m.userData.liveReflect) {
      m.envMap = target.texture; m.envMapIntensity = m.userData.paint ? .8 : 1.2; m.needsUpdate = true;
    }
  });
  return () => {
    const hidden = [car, ...hide];
    hidden.forEach(o => o.visible = false);
    cube.position.copy(car.position).setY(1.2);
    if (face < 0) { cube.update(renderer, scene); face = 0; target.texture.needsPMREMUpdate = true; } // first call fills all six faces
    else {
      cube.updateMatrixWorld();
      renderer.setRenderTarget(target, face);
      renderer.render(scene, cube.children[face] as THREE.Camera);
      renderer.setRenderTarget(null);
      face = (face + 1) % 6;
      if (face === 0) target.texture.needsPMREMUpdate = true; // re-filter once all faces are fresh
    }
    hidden.forEach(o => o.visible = true);
  };
}
