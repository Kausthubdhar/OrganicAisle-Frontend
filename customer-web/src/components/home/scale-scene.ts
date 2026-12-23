import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { produce, type ProduceKind } from './produce';

/*
 * One continuous scene: a hanging market scale the visitor can load, whose
 * contents then lift into the air and settle into a delivery crate.
 * `progress` runs 0 (scale) → 1 (close on the pan) → 2 (floating) → 3 (crate).
 */

const DIAL_MAX = 10;
const PAN_RADIUS = 1.62;
const PAN_DROP = -5.05; // pan floor, measured from the point the scale hangs from
const EXTRAS: ProduceKind[] = ['onion', 'capsicum', 'carrot', 'tomato', 'chilli', 'brinjal', 'mango', 'tomato', 'carrot', 'onion', 'chilli', 'capsicum', 'tomato', 'mango'];

type Piece = {
  mesh: THREE.Mesh;
  body: CANNON.Body | null;
  weight: number;
  landed: boolean;
  away: THREE.Vector3;
  float: THREE.Vector3;
  floatTurn: THREE.Quaternion;
  crate: THREE.Vector3;
  crateTurn: THREE.Quaternion;
  phase: number;
};

type View = { eye: [number, number, number]; look: [number, number, number]; x: number };

const wide: View[] = [
  { eye: [0, 0.05, 12.6], look: [0, -0.24, 0], x: 2.6 },
  { eye: [0, 1.17, 7.1], look: [0, -1.63, 0], x: 1.72 },
  { eye: [0, 0, 11.8], look: [0, 0, 0], x: 2.6 },
  { eye: [-1.2, 4.3, 9.4], look: [0, -0.75, 0], x: 1.85 },
];
const tall: View[] = [
  { eye: [0, 0.9, 18.5], look: [0, 1.15, 0], x: 0 },
  { eye: [0, 1.2, 13], look: [0, -2.35, 0], x: 0 },
  { eye: [0, -2.4, 17], look: [0, -2.4, 0], x: 0 },
  { eye: [0, 4.4, 16.5], look: [0, -2.1, 0], x: 0 },
];

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const ease = (value: number) => { const t = clamp01(value); return t * t * t * (t * (t * 6 - 15) + 10); };
/** Deterministic 0..1 noise, so the layout is the same on every visit. */
const seeded = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const sizeOf = (n: number) => 0.94 + seeded(n + 70) * 0.14;

function dialTexture(fontFamily: string) {
  const size = 1024, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#fbfaf3'; c.fillRect(0, 0, size, size);
  c.translate(size / 2, size / 2);
  c.fillStyle = c.strokeStyle = '#12241a';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < DIAL_MAX * 10; i++) {
    const angle = i / (DIAL_MAX * 10) * Math.PI * 2 - Math.PI / 2;
    const major = i % 10 === 0, half = i % 5 === 0;
    c.lineWidth = major ? 11 : half ? 6 : 3;
    c.beginPath();
    c.moveTo(Math.cos(angle) * 482, Math.sin(angle) * 482);
    c.lineTo(Math.cos(angle) * (major ? 420 : half ? 440 : 454), Math.sin(angle) * (major ? 420 : half ? 440 : 454));
    c.stroke();
    if (major) {
      c.font = `700 104px ${fontFamily}`;
      c.fillText(String(i / 10), Math.cos(angle) * 350, Math.sin(angle) * 350 + 8);
    }
  }
  c.fillStyle = '#1f4d2b';
  c.font = `800 92px ${fontFamily}`; c.fillText('Organica', 0, -165);
  c.font = `600 62px ${fontFamily}`; c.fillText('ఆర్గానికా', 0, 158);
  c.fillStyle = '#12241a'; c.font = `600 50px ${fontFamily}`; c.fillText('kg', 0, 232);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function brushedTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#999'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) {
    const shade = 110 + Math.floor(seeded(i) * 90);
    c.fillStyle = `rgba(${shade},${shade},${shade},.35)`;
    c.fillRect(0, seeded(i + 900) * 256, 256, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 3);
  return texture;
}

function woodTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 128;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#e2bb85'; c.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 90; i++) {
    const y = seeded(i) * 128, swing = 2 + seeded(i + 200) * 7;
    c.strokeStyle = `rgba(${90 + seeded(i + 300) * 50},${50 + seeded(i + 300) * 30},20,${0.08 + seeded(i + 400) * 0.22})`;
    c.lineWidth = 0.6 + seeded(i + 500) * 2.4;
    c.beginPath();
    for (let x = 0; x <= 1024; x += 32) c.lineTo(x, y + Math.sin(x / 190 + i) * swing);
    c.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const x = 120 + seeded(i + 600) * 800, y = 25 + seeded(i + 610) * 80;
    for (let ring = 11; ring > 0; ring -= 3) { c.strokeStyle = 'rgba(96,54,20,.45)'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, ring * 1.9, ring, 0, 0, 7); c.stroke(); }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function shadowTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!, fade = c.createRadialGradient(128, 128, 20, 128, 128, 128);
  fade.addColorStop(0, 'rgba(8,2,12,.85)'); fade.addColorStop(0.55, 'rgba(8,2,12,.5)'); fade.addColorStop(1, 'rgba(8,2,12,0)');
  c.fillStyle = fade; c.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

function stencilTexture(fontFamily: string) {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 200;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#1f4d2b'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `800 178px ${fontFamily}`;
  c.fillText('Organica', 512, 112);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildScale(fontFamily: string) {
  const rig = new THREE.Group();
  const steel = new THREE.MeshPhysicalMaterial({ color: '#d5dad9', metalness: 1, roughness: 0.34, roughnessMap: brushedTexture() });
  const enamel = new THREE.MeshPhysicalMaterial({ color: '#17663a', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 });
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(0, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const rod = add(rig, new THREE.CylinderGeometry(0.035, 0.035, 9, 12), steel, 4.6);
  add(rig, new THREE.TorusGeometry(0.17, 0.045, 12, 32), steel, 0);
  add(rig, new THREE.CylinderGeometry(0.13, 0.2, 0.3, 24), steel, -0.26);

  // Housing: a turned profile, so its edges catch the light.
  const housing = new THREE.LatheGeometry([
    [0, -0.34], [1.02, -0.34], [1.16, -0.28], [1.22, -0.14], [1.22, 0.14], [1.17, 0.26], [1.06, 0.3], [0.97, 0.29], [0.95, 0.24], [0, 0.24],
  ].map(([x, y]) => new THREE.Vector2(x, y)), 96);
  housing.rotateX(Math.PI / 2);
  add(rig, housing, enamel, -1.56);
  const bezel = add(rig, new THREE.TorusGeometry(0.965, 0.036, 20, 96), steel, -1.56, 0.29);
  bezel.castShadow = false;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.955, 96), new THREE.MeshPhysicalMaterial({ map: dialTexture(fontFamily), roughness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.06 }));
  face.position.set(0, -1.56, 0.255); face.receiveShadow = true;
  rig.add(face);

  const needle = new THREE.Group();
  const shape = new THREE.Shape([[-0.035, -0.24], [0.035, -0.24], [0.045, 0], [0.01, 0.8], [-0.01, 0.8], [-0.045, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  const red = new THREE.MeshStandardMaterial({ color: '#d42a14', roughness: 0.6 });
  const hand = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false }), red);
  hand.castShadow = true;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 32).rotateX(Math.PI / 2), steel);
  needle.add(hand, cap);
  needle.position.set(0, -1.56, 0.3);
  rig.add(needle);

  add(rig, new THREE.CylinderGeometry(0.16, 0.11, 0.26, 24), steel, -2.88);

  // Everything below the housing sinks a little as weight goes on.
  const hanger = new THREE.Group();
  rig.add(hanger);
  add(hanger, new THREE.CylinderGeometry(0.05, 0.05, 0.6, 16), steel, -3.05);
  add(hanger, new THREE.TorusGeometry(0.13, 0.035, 12, 32), steel, -3.4);

  const link = new THREE.TorusGeometry(0.062, 0.016, 8, 16).scale(0.72, 1.25, 1);
  const perChain = 20, chains = new THREE.InstancedMesh(link, steel, perChain * 3);
  chains.castShadow = true;
  const up = new THREE.Vector3(0, 1, 0), dummy = new THREE.Object3D();
  for (let chain = 0; chain < 3; chain++) {
    const angle = chain / 3 * Math.PI * 2 + Math.PI / 2;
    const from = new THREE.Vector3(Math.cos(angle) * 0.1, -3.48, Math.sin(angle) * 0.1);
    const to = new THREE.Vector3(Math.cos(angle) * PAN_RADIUS, PAN_DROP + 0.52, Math.sin(angle) * PAN_RADIUS);
    const direction = to.clone().sub(from).normalize();
    for (let i = 0; i < perChain; i++) {
      dummy.position.lerpVectors(from, to, (i + 0.5) / perChain);
      dummy.quaternion.setFromUnitVectors(up, direction).multiply(new THREE.Quaternion().setFromAxisAngle(up, i % 2 ? Math.PI / 2 : 0));
      dummy.updateMatrix();
      chains.setMatrixAt(chain * perChain + i, dummy.matrix);
    }
  }
  hanger.add(chains);

  const pan = new THREE.Group();
  pan.position.y = PAN_DROP;
  const bowl = Array.from({ length: 28 }, (_, i) => { const r = i / 27 * PAN_RADIUS; return new THREE.Vector2(r, r < 0.75 ? 0 : 0.5 * ((r - 0.75) / (PAN_RADIUS - 0.75)) ** 1.35); });
  const lip = [new THREE.Vector2(PAN_RADIUS + 0.05, 0.52), new THREE.Vector2(PAN_RADIUS + 0.06, 0.48)];
  const under = [...bowl].reverse().map((p) => new THREE.Vector2(p.x, p.y - 0.045));
  const dish = add(pan, new THREE.LatheGeometry([...bowl, ...lip, ...under], 96), new THREE.MeshPhysicalMaterial({ color: '#dfe3e2', metalness: 1, roughness: 0.42, roughnessMap: brushedTexture(), side: THREE.DoubleSide }));
  dish.receiveShadow = true;
  hanger.add(pan);
  return { rig, rod, hanger, pan, needle };
}

function buildCrate(fontFamily: string) {
  const crate = new THREE.Group(), wood = woodTexture();
  const board = (w: number, h: number, d: number, x: number, y: number, z: number, seed: number) => {
    const map = wood.clone();
    map.offset.set(seeded(seed + 60), seeded(seed + 61));
    const material = new THREE.MeshStandardMaterial({ map, color: new THREE.Color('#e9d2b0').offsetHSL(0, 0, (seeded(seed + 40) - 0.6) * 0.16), roughness: 0.82 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
    crate.add(mesh);
  };
  const W = 3.7, D = 2.4;
  for (let i = 0; i < 6; i++) board(W, 0.07, 0.36, 0, 0, -D / 2 + 0.2 + i * 0.4, i);
  for (let i = 0; i < 3; i++) {
    const y = 0.24 + i * 0.4;
    board(W + 0.12, 0.33, 0.07, 0, y, D / 2 + 0.03, 10 + i);
    board(W + 0.12, 0.33, 0.07, 0, y, -D / 2 - 0.03, 20 + i);
    board(0.07, 0.33, D, W / 2 + 0.02, y, 0, 30 + i);
    board(0.07, 0.33, D, -W / 2 - 0.02, y, 0, 35 + i);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) board(0.16, 1.26, 0.16, x * (W / 2 - 0.09), 0.6, z * (D / 2 - 0.09), 50 + x * 2 + z);
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.32), new THREE.MeshStandardMaterial({ map: stencilTexture(fontFamily), transparent: true, roughness: 0.9 }));
  mark.position.set(0, 0.64, D / 2 + 0.071);
  crate.add(mark);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.75, D * 2.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, toneMapped: false }));
  ground.position.y = -0.06;
  crate.add(ground);
  return crate;
}

/** Collision shape for the pan: a flat floor, sloping sides and an unseen rim. */
function panBody() {
  // Raised a touch: under a full load, contacts sink slightly into the floor.
  const body = new CANNON.Body({ mass: 0, position: new CANNON.Vec3(0, 0.05, 0) });
  body.addShape(new CANNON.Box(new CANNON.Vec3(1.1, 0.2, 1.1)), new CANNON.Vec3(0, -0.2, 0));
  const basis = new THREE.Matrix4(), turn = new THREE.Quaternion(), sides = 18;
  const plank = (angle: number, r0: number, y0: number, r1: number, y1: number) => {
    const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const slope = out.clone().multiplyScalar(r1 - r0).setY(y1 - y0);
    const length = slope.length(); slope.normalize();
    const tangent = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
    const normal = new THREE.Vector3().crossVectors(slope, tangent).normalize();
    if (normal.dot(out) > 0) normal.negate();
    basis.makeBasis(new THREE.Vector3().crossVectors(normal, slope), normal, slope);
    turn.setFromRotationMatrix(basis);
    const centre = out.clone().multiplyScalar((r0 + r1) / 2).setY((y0 + y1) / 2).addScaledVector(normal, -0.15);
    body.addShape(new CANNON.Box(new CANNON.Vec3(0.34, 0.15, length / 2 + 0.03)), new CANNON.Vec3(centre.x, centre.y, centre.z), new CANNON.Quaternion(turn.x, turn.y, turn.z, turn.w));
  };
  for (let i = 0; i < sides; i++) {
    const angle = i / sides * Math.PI * 2;
    plank(angle, 0.75, 0, 1.24, 0.2);
    plank(angle, 1.24, 0.2, PAN_RADIUS, 0.5);
    plank(angle, PAN_RADIUS - 0.02, 0.5, PAN_RADIUS + 0.04, 2.6);
  }
  return body;
}

export function createScaleScene(canvas: HTMLCanvasElement, still: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(new RoomEnvironment(), 0.03);
  generator.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.52;

  const sun = new THREE.DirectionalLight('#fff1d6', 3);
  sun.position.set(-4.5, 8, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 6, bottom: -6, near: 1, far: 26 });
  const rim = new THREE.DirectionalLight('#dff0ff', 1.1);
  rim.position.set(6, 3, -5);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const stage = new THREE.Group(); // shifts sideways to leave room for copy
  scene.add(stage, rim);
  stage.add(sun, sun.target);

  const font = getComputedStyle(document.body).fontFamily;
  const { rig, rod, hanger, pan, needle } = buildScale(font);
  const crate = buildCrate(font);
  const pieces = new THREE.Group();
  stage.add(rig, crate, pieces);

  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -15, 0) });
  world.allowSleep = true;
  (world.solver as CANNON.GSSolver).iterations = 14;
  world.defaultContactMaterial.friction = 0.45;
  world.defaultContactMaterial.restitution = 0.16;
  world.addBody(panBody());

  const items: Piece[] = [];
  let progress = 0, target = 0, sway = 0, swaySpeed = 0, reading = 0, readingSpeed = 0;
  let narrow = false, running = false, frame = 0, last = 0, spawned = 0, drops: Array<() => void> = [], dropTimer = 0;
  const pointer = new THREE.Vector2(), drift = new THREE.Vector2();

  function layOut() {
    // Long things lie flat on the bottom; round things stack on top.
    const order = items.map((item, i) => ({ item, i }));
    order.forEach(({ item, i }, n) => {
      const spiral = 0.52 * Math.sqrt(n + 0.6), angle = n * 2.39996;
      item.float.set(Math.cos(angle) * spiral * (narrow ? 0.78 : 0.84), Math.sin(angle) * spiral * 1.06 + (narrow ? -0.9 : 0), (seeded(i + 3) - 0.5) * 1.6);
      item.floatTurn.setFromEuler(new THREE.Euler(seeded(i) * 6, seeded(i + 1) * 6, seeded(i + 2) * 6));
      const perLayer = 15, layer = Math.floor(n / perLayer), slot = n % perLayer, column = slot % 5, row = Math.floor(slot / 5);
      const long = Boolean(item.mesh.userData.long);
      item.crate.set(
        (column - 2) * 0.68 + (layer % 2) * 0.2 + (seeded(i + 5) - 0.5) * 0.1,
        0.58 + layer * 0.44 + (long ? 0.12 : 0) + seeded(i + 8) * 0.08,
        (row - 1) * 0.68 + (layer % 2) * 0.12 + (seeded(i + 6) - 0.5) * 0.1,
      );
      if (long) item.crateTurn.setFromEuler(new THREE.Euler(0.25 * (seeded(i) - 0.5), seeded(i + 4) * 1.2 - 0.6, Math.PI / 2 + 0.3 * (seeded(i + 1) - 0.5)));
      else item.crateTurn.setFromEuler(new THREE.Euler((seeded(i) - 0.4) * 1.5, seeded(i + 1) * 6, (seeded(i + 2) - 0.5) * 1.5));
    });
  }

  function makePiece(kind: ProduceKind, weight: number, body: CANNON.Body | null) {
    const model = produce(kind), n = spawned++;
    const mesh = new THREE.Mesh(model.geometry, model.material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.long = model.long;
    mesh.scale.setScalar(sizeOf(n));
    pieces.add(mesh);
    const angle = n * 2.4;
    const piece: Piece = {
      mesh, body, weight, landed: false, phase: seeded(n) * 6,
      away: new THREE.Vector3(Math.cos(angle) * 11, Math.sin(angle) * 9, -2),
      float: new THREE.Vector3(), floatTurn: new THREE.Quaternion(), crate: new THREE.Vector3(), crateTurn: new THREE.Quaternion(),
    };
    return piece;
  }

  EXTRAS.forEach((kind) => items.push(makePiece(kind, 0, null)));
  layOut();

  function dropOne(kind: ProduceKind, weight: number) {
    const model = produce(kind), n = spawned;
    const body = new CANNON.Body({ mass: 0.6, linearDamping: 0.12, angularDamping: 0.45, sleepSpeedLimit: 0.25, sleepTimeLimit: 0.6 });
    const size = sizeOf(n);
    model.balls.forEach(([x, y, z, r]) => body.addShape(new CANNON.Sphere(r * size), new CANNON.Vec3(x * size, y * size, z * size)));
    const angle = seeded(n) * 6.28, spread = 0.15 + seeded(n + 1) * 0.5;
    // Chains leave the front open, so produce is tossed in from there.
    body.position.set(Math.cos(angle) * spread, 1.75 + seeded(n + 2) * 0.4, 0.25 + Math.sin(angle) * spread);
    body.quaternion.setFromEuler(seeded(n + 3) * 6, seeded(n + 4) * 6, seeded(n + 5) * 6);
    body.angularVelocity.set((seeded(n + 6) - 0.5) * 7, 0, (seeded(n + 7) - 0.5) * 7);
    body.velocity.set(0, -2.5, 0);
    const piece = makePiece(kind, weight, body);
    body.addEventListener('collide', () => {
      if (piece.landed) return;
      piece.landed = true;
      swaySpeed += (seeded(n + 9) - 0.5) * 0.35;
      readingSpeed += weight * 3;
    });
    world.addBody(body);
    items.unshift(piece);
    layOut();
  }

  const pose = new THREE.Vector3(), turn = new THREE.Quaternion(), panTurn = new THREE.Quaternion(), panMatrix = new THREE.Matrix4(), spin = new THREE.Quaternion(), axis = new THREE.Vector3(0.3, 1, 0.2).normalize();
  const eye = new THREE.Vector3(), look = new THREE.Vector3();
  const band = { top: 0.3, bottom: 0.7 }, fitted: View = { ...tall[0] };

  /** On tall screens the scale is framed inside the gap the page leaves for it. */
  function frameScale() {
    const top = 2.85, bottom = -2.4, room = Math.max(0.2, band.bottom - band.top);
    const height = Math.max((top - bottom) / room, 3.7 / camera.aspect);
    const middle = (top + bottom) / 2 + height * ((band.top + band.bottom) / 2 - 0.5);
    fitted.eye = [0, middle + 0.2, height / 2 / Math.tan(THREE.MathUtils.degToRad(15))];
    fitted.look = [0, middle, 0];
  }

  function placeCamera(time: number) {
    const views = narrow ? [fitted, ...tall.slice(1)] : wide, step = Math.min(2, Math.floor(progress)), t = ease(progress - step);
    const a = views[step], b = views[step + 1];
    const between = (from: number, to: number) => from + (to - from) * t;
    eye.set(between(a.eye[0], b.eye[0]), between(a.eye[1], b.eye[1]), between(a.eye[2], b.eye[2]));
    look.set(between(a.look[0], b.look[0]), between(a.look[1], b.look[1]), 0);
    // Wide layouts are drawn for 16:10; squarer windows pull back to fit.
    const fit = narrow ? 1 : Math.max(1, 1.5 / camera.aspect);
    eye.z *= fit;
    stage.position.x = between(a.x, b.x) * (narrow ? 1 : Math.min(1.15, camera.aspect * fit / 1.6));
    drift.lerp(pointer, 0.05);
    camera.position.set(eye.x + drift.x * 0.35 + Math.sin(time * 0.3) * 0.04, eye.y - drift.y * 0.22, eye.z);
    camera.lookAt(look);
  }

  function update(delta: number, time: number) {
    progress += (target - progress) * (still ? 1 : 1 - Math.exp(-delta * 7));

    if (progress < 0.9) {
      world.step(1 / 60, delta, 3);
      dropTimer -= delta;
      if (drops.length && dropTimer <= 0) { drops.shift()!(); dropTimer = 0.13; }
    }

    const weight = items.reduce((sum, item) => sum + (item.landed ? item.weight : 0), 0);
    readingSpeed += ((weight - reading) * 60 - readingSpeed * 7) * delta;
    reading = Math.max(0, reading + readingSpeed * delta);
    needle.rotation.z = -reading / DIAL_MAX * Math.PI * 2;
    hanger.position.y = -reading * 0.018;

    swaySpeed += (-sway * 9 - swaySpeed * 0.9) * delta;
    sway += swaySpeed * delta;
    rig.rotation.z = sway + Math.sin(time * 0.8) * 0.006 + drift.x * 0.012;
    rig.rotation.y = Math.sin(time * 0.5) * 0.02 + drift.x * 0.05;
    rig.position.y = 2.95 + ease(clamp01(progress - 1.12) * 1.25) * 9.5;
    crate.position.y = -8 + ease(clamp01(progress - 2) * 1.35) * 6.7;
    crate.rotation.y = -0.32 + ease(clamp01(progress - 2)) * 0.52;
    crate.visible = progress > 2;
    rig.visible = progress < 2;

    rig.updateMatrixWorld(true);
    stage.updateMatrixWorld(true);
    panMatrix.copy(stage.matrixWorld).invert().multiply(pan.matrixWorld);
    panTurn.setFromRotationMatrix(panMatrix);

    items.forEach((item, i) => {
      const { mesh, body } = item;
      const stagger = (i % 14) / 14 * 0.3;
      const lift = ease((progress - 1.05 - stagger) / 0.62), fall = ease((progress - 2.12 - stagger) / 0.55);
      if (body) {
        pose.set(body.position.x, body.position.y, body.position.z).applyMatrix4(panMatrix);
        turn.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w).premultiply(panTurn);
      } else {
        pose.copy(item.away); turn.copy(item.floatTurn);
      }
      mesh.visible = Boolean(body) || lift > 0;
      if (lift > 0) {
        pose.lerp(item.float, lift);
        pose.y += Math.sin(time * 0.9 + item.phase) * 0.07 * lift * (1 - fall);
        spin.setFromAxisAngle(axis, time * 0.22 + item.phase);
        turn.slerp(spin.multiply(item.floatTurn), lift * (1 - fall * 0.999));
      }
      if (fall > 0) {
        mesh.position.copy(item.crate).applyAxisAngle(THREE.Object3D.DEFAULT_UP, crate.rotation.y).add(crate.position);
        pose.lerp(mesh.position, fall);
        pose.y += Math.sin(fall * Math.PI) * 0.9;
        spin.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, crate.rotation.y).multiply(item.crateTurn);
        turn.slerp(spin, fall);
      }
      mesh.position.copy(pose);
      mesh.quaternion.copy(turn);
    });
    placeCamera(time);
  }

  /** `top` and `bottom` bound the free space for the scale, as fractions of the height. */
  function resize(top = band.top, bottom = band.bottom) {
    Object.assign(band, { top, bottom });
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    narrow = width < 820 || width / height < 0.95;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // There the rope would cross the headline, so only the ring shows.
    rod.visible = !narrow;
    frameScale();
    layOut();
    if (!running) { update(0, last / 1000); renderer.render(scene, camera); }
  }

  function loop(now: number) {
    frame = requestAnimationFrame(loop);
    const delta = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = Math.max(last, now);
    update(delta, now / 1000);
    renderer.render(scene, camera);
  }

  return {
    drop(kind: ProduceKind, count: number, kilos: number) {
      if (!still) { for (let i = 0; i < count; i++) drops.push(() => dropOne(kind, kilos / count)); return; }
      // Without motion: settle everything out of sight, then draw one frame.
      for (let i = 0; i < count; i++) { dropOne(kind, kilos / count); for (let s = 0; s < 50; s++) world.step(1 / 60); }
      reading = items.reduce((sum, item) => sum + item.weight, 0); readingSpeed = 0;
      items.forEach((item) => { item.landed = true; });
      update(0, 0); renderer.render(scene, camera);
    },
    clear() {
      drops = [];
      for (const item of items.filter((piece) => piece.body)) {
        world.removeBody(item.body!);
        pieces.remove(item.mesh);
        items.splice(items.indexOf(item), 1);
      }
      layOut();
      if (still) { reading = 0; update(0, 0); renderer.render(scene, camera); }
    },
    setProgress(value: number) { target = value; },
    setPointer(x: number, y: number) { pointer.set(x, y); },
    setRunning(next: boolean) {
      if (still || next === running) return;
      running = next;
      cancelAnimationFrame(frame);
      if (running) { last = performance.now(); frame = requestAnimationFrame(loop); }
    },
    resize,
    dispose() {
      cancelAnimationFrame(frame);
      environment.dispose();
      renderer.dispose();
    },
  };
}

export type ScaleScene = ReturnType<typeof createScaleScene>;
