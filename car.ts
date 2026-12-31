import * as THREE from 'three';
import { box, mat } from './world';

// Smooth body skinned over cross-sections: [z, half width, bottom, top]
function loft(stations: number[][], m: THREE.Material, arches = false) {
  const curve = (pick: (s: number[]) => THREE.Vector3) => new THREE.CatmullRomCurve3(stations.map(pick), false, 'catmullrom', .5);
  const side = curve(([z,w]) => new THREE.Vector3(z,w,0)), height = curve(([z,,lo,hi]) => new THREE.Vector3(z,lo,hi));
  const S = 64, M = 48, pos: number[] = [], index: number[] = [];
  const pow = (v: number, e: number) => Math.sign(v) * Math.abs(v)**e;
  for (let i = 0; i <= S; i++) {
    const a = side.getPoint(i/S), h = height.getPoint(i/S);
    for (let j = 0; j < M; j++) {
      const t = j/M*Math.PI*2, c = Math.cos(t), n = Math.sin(t);
      const x = a.y * pow(c,.45) * (1 - .16*Math.max(0,n)); // sides lean in toward the top
      let y = (h.y+h.z)/2 + (h.z-h.y)/2 * pow(n,.55);
      const dz = Math.abs(a.x) - 1.45;
      if (arches && Math.abs(x) > .6 && Math.abs(dz) < .56) y = Math.max(y, .48 + Math.sqrt(.56**2 - dz*dz));
      pos.push(x, y, a.x);
    }
  }
  for (let i = 0; i < S; i++) for (let j = 0; j < M; j++) {
    const p = i*M+j, q = i*M+(j+1)%M;
    index.push(p, q, p+M, q, q+M, p+M);
  }
  for (const [ring, front] of [[0,false],[S,true]] as const) { // flat end caps
    const start = pos.length/3; let cy = 0;
    for (let j = 0; j < M; j++) { const k = (ring*M+j)*3; pos.push(pos[k], pos[k+1], pos[k+2]); cy += pos[k+1]/M; }
    pos.push(0, cy, pos[ring*M*3+2]);
    for (let j = 0; j < M; j++) {
      const p = start+j, q = start+(j+1)%M;
      index.push(start+M, front ? p : q, front ? q : p);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}

export function buildCar() {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x007d8f, emissive: 0x00343c, metalness: .35, roughness: .4, clearcoat: 1, clearcoatRoughness: .03 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0d1626, metalness: .9, roughness: .05 });
  const carbon = mat(0x11131a), silver = new THREE.MeshStandardMaterial({ color: 0xc4ccda, metalness: 1, roughness: .25 });
  for (const m of [paint, glass, silver]) m.userData.liveReflect = true;
  paint.userData.paint = true; paint.color.set(0x008a96); paint.roughness = .45; paint.metalness = .45;
  const white = mat(0xf4fbff, true), tail = new THREE.MeshBasicMaterial({ color: 0xff1a2a }), teal = mat(0x3ee6c8, true);

  car.add(loft([[-2.38,.98,.52,1.08],[-2.1,1.11,.44,1.17],[-1.45,1.18,.4,1.18],[-.65,1.02,.36,1.07],[.1,1,.36,1.05],
    [.85,1.06,.36,1.08],[1.45,1.14,.4,1.07],[2.05,1.02,.4,.92],[2.42,.8,.43,.7]], paint, true));
  car.add(loft([[-1.75,.58,.98,1.12],[-1.05,.76,.98,1.44],[-.35,.8,.98,1.56],[.25,.76,.98,1.48],[1,.68,.98,1.08]], glass));
  car.add(loft([[-.92,.46,1.39,1.48],[-.4,.54,1.49,1.585],[.12,.46,1.4,1.52]], paint));
  for (const s of [-1,1]) {
    box(car, carbon, .54,.17,.14, s*.55,.76,2.39, s*.18);           // headlight housing with twin lenses
    for (const k of [-.12,.12]) {
      const lens = new THREE.Mesh(new THREE.SphereGeometry(.065,16,10), white); lens.position.set(s*(.55+k),.76,2.47 - s*s*Math.abs(k)*.1); car.add(lens);
    }
    box(car, white, .5,.025,.05, s*.55,.865,2.43, s*.18);           // daytime running strip
    box(car, teal, .05,.2,.08, s*.72,.6,2.41);                      // signature blades
    box(car, carbon, .1,.2,1.6, s*1.09,.5,0);                      // side skirts
    box(car, teal, .03,.04,1.6, s*1.15,.42,0);
    box(car, carbon, .3,.04,.08, s*.93,1.11,.68);                 // mirror stalk and pod
    const pod = new THREE.Mesh(new THREE.SphereGeometry(.12,16,10).scale(1.3,.75,1), paint); pod.position.set(s*1.12,1.16,.68); car.add(pod);
    box(car, carbon, .08,.4,.28, s*.7,1.3,-2.02);                  // wing stands
    box(car, carbon, .1,.3,.55, s*1.12,1.52,-2.1);                 // wing end plates
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,.2,12), silver);
    pipe.rotation.x = Math.PI/2; pipe.position.set(s*.32,.52,-2.4); car.add(pipe);
  }
  box(car, carbon, 2.2,.07,.45, 0,1.53,-2.1);                      // rear wing
  box(car, carbon, 1.3,.18,.1, 0,.62,2.44);                        // front intake
  box(car, carbon, 1.7,.06,.34, 0,.4,2.26);                         // splitter
  box(car, carbon, 1.6,.28,.2, 0,.55,-2.32);                       // diffuser
  for (const x of [-.55,0,.55]) box(car, carbon, .05,.22,.4, x,.42,-2.3);
  // rear fascia: honeycomb mesh framed by a red light loop
  const hc = document.createElement('canvas'); hc.width = 256; hc.height = 64;
  const h = hc.getContext('2d')!; h.fillStyle = '#16070a'; h.fillRect(0,0,256,64); h.strokeStyle = '#6a2a30'; h.lineWidth = 1.5;
  for (let r = 0; r < 9; r++) for (let q = 0; q < 30; q++) {
    h.beginPath(); for (let k = 0; k < 6; k++) h.lineTo(q*9 + (r%2)*4.5 + Math.cos(k*Math.PI/3+.52)*5, r*8 + Math.sin(k*Math.PI/3+.52)*5); h.closePath(); h.stroke();
  }
  const mesh = new THREE.CanvasTexture(hc); mesh.colorSpace = THREE.SRGBColorSpace;
  const fascia = new THREE.Mesh(new THREE.PlaneGeometry(1.74,.5), new THREE.MeshBasicMaterial({ map: mesh }));
  fascia.position.set(0,.82,-2.425); fascia.rotation.y = Math.PI; car.add(fascia);
  const loop = [[-.82,.66],[-.9,.86],[-.78,1.04],[0,1.09],[.78,1.04],[.9,.86],[.82,.66]].map(([x,y]) => new THREE.Vector3(x,y,-2.45));
  car.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop), 60, .025, 8), tail));
  for (const s of [-1,1]) for (let k = 0; k < 6; k++) box(car, tail, .045,.06,.03, s*(.4+k*.065),.96,-2.45);
  for (const z of [-.95,-1.15,-1.35]) box(car, carbon, .9,.03,.09, 0,1.19,z-.55);

  const tyre = new THREE.CylinderGeometry(.48,.48,.4,24).rotateZ(Math.PI/2);
  const rim = new THREE.CylinderGeometry(.36,.36,.42,32).rotateZ(Math.PI/2);
  const hub = new THREE.CylinderGeometry(.09,.09,.47,10).rotateZ(Math.PI/2);
  const wheels: THREE.Group[] = [], front: THREE.Group[] = [];
  for (const z of [-1.45,1.45]) for (const x of [-1.02,1.02]) {
    const pivot = new THREE.Group(), spin = new THREE.Group();
    pivot.position.set(x,.48,z); pivot.add(spin); car.add(pivot);
    spin.add(new THREE.Mesh(tyre, carbon), new THREE.Mesh(rim, glass), new THREE.Mesh(hub, teal));
    for (let k = 0; k < 10; k++) {
      const spoke = box(spin, silver, .43,.035,.33, 0,0,0);
      const a = k*Math.PI*2/10;
      spoke.rotation.x = -a; spoke.position.set(0, Math.sin(a)*.19, Math.cos(a)*.19);
    }
    wheels.push(spin); if (z > 0) front.push(pivot);
  }

  return {
    group: car,
    update(speed: number, steer: number, braking: boolean, dt: number) {
      for (const w of wheels) w.rotation.x += speed / .48 * dt;
      for (const f of front) f.rotation.y += (steer*.35 - f.rotation.y) * Math.min(1, dt*12);
      tail.color.set(braking ? 0xff6060 : 0xff1a2a);
    },
  };
}
