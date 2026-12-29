import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { produce, type ProduceKind } from './produce';

/*
 * One continuous walk: a shopper carries a basket down a market aisle, produce
 * hops off the shelves into it, and the basket ends up at a front door.
 * `progress` runs 0 (entrance) → 1 and 2 (further along) → 3 (the door).
 *
 * The shelves are instanced and unshadowed, so the whole aisle costs about a
 * dozen draw calls. Only the basket has real shadows and physics.
 */

export type Label = { kind: ProduceKind; name: string; price: string };
/** Screen fractions: where each panel's copy ends, and where the opening tray begins. */
export type Room = { copy: number[]; tray: number; floor: number };

const AISLE = 1.45; // half the width of the walkway
const CRATE = { length: 1.24, depth: 0.88, height: 0.27, wall: 0.045, tilt: 0.4 };
const START = 5, DOOR = -27;
const STOPS = [7.2, 1.2, -7.5, -20.6]; // camera z at each panel
const MAX_PIECES = 34;

const PAINT = { red: '#e2402f', green: '#2f8f3c', ink: '#1d3a2a', carrot: '#f47a20', yellow: '#ffc845', rind: '#d3ebae', white: '#ffffff' };

type Shelf = { crate: string; size: number; cols: number; rows: number; layers: number; lift: number };
const shelves: Record<ProduceKind, Shelf> = {
  tomato: { crate: PAINT.green, size: 0.42, cols: 4, rows: 3, layers: 2, lift: 0.15 },
  brinjal: { crate: PAINT.yellow, size: 0.41, cols: 4, rows: 3, layers: 2, lift: 0.16 },
  mango: { crate: PAINT.green, size: 0.4, cols: 4, rows: 3, layers: 2, lift: 0.16 },
  onion: { crate: PAINT.rind, size: 0.42, cols: 4, rows: 3, layers: 2, lift: 0.14 },
  carrot: { crate: PAINT.green, size: 0.56, cols: 6, rows: 1, layers: 2, lift: 0.1 },
  chilli: { crate: PAINT.red, size: 0.62, cols: 8, rows: 1, layers: 2, lift: 0.07 },
  capsicum: { crate: PAINT.carrot, size: 0.42, cols: 4, rows: 3, layers: 2, lift: 0.16 },
  melon: { crate: PAINT.yellow, size: 0.88, cols: 2, rows: 1, layers: 1, lift: 0.32 },
};
const kinds = Object.keys(shelves) as ProduceKind[];
const BASKET_SCALE: Record<ProduceKind, number> = { tomato: 0.5, brinjal: 0.52, mango: 0.52, onion: 0.5, carrot: 0.68, chilli: 0.7, capsicum: 0.5, melon: 0.72 };

/** Hops into the basket by itself as the visitor walks: [progress, kind]. */
const alongTheWay: Array<[number, ProduceKind]> = [
  [0.32, 'mango'], [0.5, 'carrot'], [0.68, 'tomato'], [0.86, 'onion'], [1.12, 'capsicum'], [1.26, 'brinjal'],
  [1.4, 'chilli'], [1.5, 'chilli'], [1.6, 'tomato'], [1.72, 'carrot'], [1.84, 'mango'], [1.94, 'onion'], [2.04, 'capsicum'], [2.14, 'tomato'],
];

type Crate = { kind: ProduceKind; matrix: THREE.Matrix4; top: THREE.Vector3; side: number };
type Piece = { mesh: THREE.Mesh; body: CANNON.Body };
type Flight = { mesh: THREE.Mesh; kind: ProduceKind; from: THREE.Vector3; entry: THREE.Vector3; turn: THREE.Vector3; age: number; time: number; height: number; keep: boolean; size: number };

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const ease = (value: number) => { const t = clamp01(value); return t * t * (3 - 2 * t); };
const lerp = THREE.MathUtils.lerp;
/** Deterministic 0..1 noise, so the shelves look the same on every visit. */
const seeded = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** Many painted boxes in one draw call. */
function boxes(list: Array<{ matrix: THREE.Matrix4; color: string }>, material: THREE.Material) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, list.length), color = new THREE.Color();
  list.forEach((box, i) => { mesh.setMatrixAt(i, box.matrix); mesh.setColorAt(i, color.set(box.color)); });
  mesh.frustumCulled = false;
  return mesh;
}

function box(parent: THREE.Matrix4 | null, x: number, y: number, z: number, w: number, h: number, d: number) {
  const matrix = new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z);
  return parent ? matrix.premultiply(parent) : matrix;
}

function buildAisle(small: boolean) {
  const group = new THREE.Group(), crates: Crate[] = [];
  const tiers = small ? 2 : 3, perSide = Math.floor((START - (DOOR + 9)) / (CRATE.length + 0.06));
  const painted: Array<{ matrix: THREE.Matrix4; color: string }> = [];
  const placed = new Map<ProduceKind, THREE.Matrix4[]>(kinds.map((kind) => [kind, []]));
  const dummy = new THREE.Object3D(), turn = new THREE.Euler();
  let seed = 0;

  for (const side of [-1, 1]) {
    const length = perSide * (CRATE.length + 0.06), middle = START - length / 2;
    for (let tier = 0; tier < tiers; tier++) {
      const x = side * (AISLE + 0.44 + tier * 0.9), y = 0.62 + tier * 0.46;
      // The counter under each row, with a pale lip that catches the eye down the aisle.
      painted.push({ matrix: box(null, x, y / 2 - 0.14, middle, 0.8, y - 0.1, length), color: tier % 2 ? PAINT.ink : PAINT.green });
      painted.push({ matrix: box(null, side * (AISLE + 0.005 + tier * 0.9), y - 0.2, middle, 0.06, 0.09, length), color: PAINT.white });
      for (let i = 0; i < perSide; i++) {
        const kind = kinds[(i * 3 + tier * 2 + (side > 0 ? 5 : 0)) % kinds.length], shelf = shelves[kind];
        const z = START - (i + 0.5) * (CRATE.length + 0.06);
        const matrix = new THREE.Matrix4().makeRotationZ(side * CRATE.tilt).setPosition(x, y, z);
        const { length: L, depth: D, height: H, wall: T } = CRATE;
        painted.push(
          { matrix: box(matrix, 0, 0, 0, D, T, L), color: '#16301f' },
          { matrix: box(matrix, D / 2, H / 2, 0, T, H, L), color: shelf.crate },
          { matrix: box(matrix, -D / 2, H / 2, 0, T, H, L), color: shelf.crate },
          { matrix: box(matrix, 0, H / 2, L / 2, D, H, T), color: shelf.crate },
          { matrix: box(matrix, 0, H / 2, -L / 2, D, H, T), color: shelf.crate },
        );
        crates.push({ kind, matrix, side, top: new THREE.Vector3(0, H + 0.12, 0).applyMatrix4(matrix) });

        const long = shelf.rows === 1 && shelf.cols > 2;
        for (let layer = 0; layer < shelf.layers; layer++) {
          const cols = shelf.cols - (layer && !long ? 1 : 0), rows = Math.max(1, shelf.rows - layer);
          for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
            const n = seed++;
            const across = (c - (cols - 1) / 2) * ((L - 0.14) / shelf.cols), deep = (r - (rows - 1) / 2) * ((D - 0.1) / shelf.rows);
            dummy.position.set(deep + (seeded(n) - 0.5) * 0.05, 0.03 + shelf.lift + layer * shelf.lift * (long ? 1.5 : 1.15), across + (seeded(n + 1) - 0.5) * 0.05);
            if (long) turn.set((seeded(n + 2) - 0.5) * 0.7, 0, side * (Math.PI / 2 + (seeded(n + 3) - 0.5) * 0.3), 'XYZ');
            else if (kind === 'melon') turn.set(0.5 + seeded(n) * 0.6, seeded(n + 2) * 6, 0.3);
            else turn.set((seeded(n + 2) - 0.5) * 2.4, seeded(n + 3) * 6, side * 0.5 + (seeded(n + 4) - 0.5) * 1.6);
            dummy.rotation.copy(turn);
            dummy.scale.setScalar(shelf.size * (0.92 + seeded(n + 5) * 0.16));
            dummy.updateMatrix();
            placed.get(kind)!.push(dummy.matrix.clone().premultiply(matrix));
          }
        }
      }
    }
  }

  group.add(boxes(painted, new THREE.MeshStandardMaterial({ roughness: 0.62 })));
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }), shade = new THREE.Color();
  for (const [kind, matrices] of placed) {
    const mesh = new THREE.InstancedMesh(produce(kind, small ? 0.24 : 0.32).geometry, skin, matrices.length);
    matrices.forEach((matrix, i) => { mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, shade.setScalar(0.82 + seeded(i + 40) * 0.36)); });
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return { group, crates };
}

/** Pale tiles over whatever colour the page is; fog hides where the floor stops. */
function buildFloor() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.clearRect(0, 0, 256, 256);
  c.fillStyle = 'rgba(255,255,255,.62)'; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
  map.repeat.set(24, 40);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34.8, 58).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  floor.position.z = -16;
  return floor;
}

function softShadow(width: number, depth: number, strength: number) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!, fade = c.createRadialGradient(64, 64, 8, 64, 64, 64);
  fade.addColorStop(0, `rgba(29,58,42,${strength})`); fade.addColorStop(0.5, `rgba(29,58,42,${strength * 0.5})`); fade.addColorStop(1, 'rgba(29,58,42,0)');
  c.fillStyle = fade; c.fillRect(0, 0, 128, 128);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, toneMapped: false }));
  mesh.position.y = 0.01;
  return mesh;
}

const HOLD = { width: 0.66, depth: 0.42, flare: 0.13, height: 0.66 }; // inside of the basket

/** A red supermarket basket: slatted sides, a thick rim, two handles and the logo. */
function buildBasket(plate: THREE.Texture) {
  const basket = new THREE.Group();
  const red = new THREE.MeshPhysicalMaterial({ color: PAINT.red, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: PAINT.ink, roughness: 0.6 });
  const { width: W, depth: D, flare: F, height: H } = HOLD;
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    basket.add(mesh);
    return mesh;
  };
  const ring = (y: number, thickness: number, grow = 0) => {
    const out = F * y / H + grow, w = W + out, d = D + out, r = 0.14, shape = new THREE.CurvePath<THREE.Vector3>();
    const corners: Array<[number, number, number, number]> = [[w, d, 1, 1], [-w, d, -1, 1], [-w, -d, -1, -1], [w, -d, 1, -1]];
    const at = (x: number, z: number) => new THREE.Vector3(x, y, z);
    corners.forEach(([x, z, sx, sz], i) => {
      const [nx, nz, nsx, nsz] = corners[(i + 1) % 4], alongX = i % 2 === 0;
      shape.add(new THREE.QuadraticBezierCurve3(alongX ? at(x, z - r * sz) : at(x - r * sx, z), at(x, z), alongX ? at(x - r * sx, z) : at(x, z - r * sz)));
      shape.add(new THREE.LineCurve3(alongX ? at(x - r * sx, z) : at(x, z - r * sz), alongX ? at(nx - r * nsx, nz) : at(nx, nz - r * nsz)));
    });
    return new THREE.TubeGeometry(shape as unknown as THREE.Curve<THREE.Vector3>, 96, thickness, 10, true);
  };
  add(ring(H, 0.05, 0.02), red);
  add(ring(H * 0.86, 0.026, 0.01), red);
  add(ring(H * 0.4, 0.022, 0.01), red);
  add(ring(0.02, 0.035), red);
  add(new THREE.BoxGeometry(W * 2 - 0.04, 0.04, D * 2 - 0.04).translate(0, 0.02, 0), red);

  // Upright slats, one instanced mesh for all four sides.
  const slats: THREE.Matrix4[] = [], slat = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
  const upright = (x: number, z: number, ox: number, oz: number) => {
    const low = new THREE.Vector3(x, 0.02, z), high = new THREE.Vector3(x * (1 + (ox ? 0 : F / W)) + ox * F, H, z * (1 + (oz ? 0 : F / D)) + oz * F);
    slat.position.lerpVectors(low, high, 0.5);
    slat.quaternion.setFromUnitVectors(up, high.clone().sub(low).normalize());
    slat.scale.set(ox ? 0.028 : 0.062, high.distanceTo(low), ox ? 0.062 : 0.028);
    slat.updateMatrix(); slats.push(slat.matrix.clone());
  };
  for (let i = 0; i < 10; i++) { const x = lerp(-W + 0.09, W - 0.09, i / 9); upright(x, D, 0, 1); upright(x, -D, 0, -1); }
  for (let i = 0; i < 6; i++) { const z = lerp(-D + 0.09, D - 0.09, i / 5); upright(W, z, 1, 0); upright(-W, z, -1, 0); }
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), red, slats.length);
  slats.forEach((matrix, i) => bars.setMatrixAt(i, matrix));
  bars.castShadow = bars.receiveShadow = true;
  basket.add(bars);

  for (const lean of [1, -1]) {
    const handle = new THREE.Group(), reach = W + F - 0.02;
    const arch = new THREE.CatmullRomCurve3([[-reach, 0, 0], [-reach + 0.05, 0.3, 0], [-reach + 0.24, 0.47, 0], [0, 0.5, 0], [reach - 0.24, 0.47, 0], [reach - 0.05, 0.3, 0], [reach, 0, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const bow = new THREE.Mesh(new THREE.TubeGeometry(arch, 48, 0.026, 10), dark), grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.36, 6, 14).rotateZ(Math.PI / 2).translate(0, 0.5, 0), dark);
    bow.castShadow = grip.castShadow = true;
    handle.add(bow, grip);
    handle.position.set(0, H, lean * 0.1);
    handle.rotation.x = lean * 1.22;
    basket.add(handle);
  }

  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.25), new THREE.MeshStandardMaterial({ map: plate, transparent: true, roughness: 0.5 }));
  sign.position.set(0, H * 0.62, D + F * 0.62 + 0.045);
  sign.rotation.x = Math.atan2(F, H);
  basket.add(sign);
  return basket;
}

/** Slab sides that lean out like the basket, carried on upwards so nothing misses. */
function basketBody() {
  const body = new CANNON.Body({ mass: 0 }), { width: W, depth: D, flare: F, height: H } = HOLD, lean = Math.atan2(F, H);
  body.addShape(new CANNON.Box(new CANNON.Vec3(2, 0.2, 2)), new CANNON.Vec3(0, -0.16, 0));
  const wall = (x: number, z: number) => {
    const turn = new CANNON.Quaternion();
    if (x) turn.setFromEuler(0, 0, -x * lean); else turn.setFromEuler(z * lean, 0, 0);
    const thick = 0.2, out = thick - 0.02;
    const size = x ? new CANNON.Vec3(thick, 1.6, 2) : new CANNON.Vec3(2, 1.6, thick);
    const middle = F * 0.8 / H;
    body.addShape(new CANNON.Box(size), new CANNON.Vec3(x * (W + middle + out), 0.8, z * (D + middle + out)), turn);
  };
  wall(1, 0); wall(-1, 0); wall(0, 1); wall(0, -1);
  return body;
}

/** The front door the walk ends at. No house: the page's colour is the wall. */
function buildDoor() {
  const group = new THREE.Group(), hinge = new THREE.Group();
  const paint = (color: string, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness });
  const white = paint(PAINT.white), red = paint(PAINT.red, 0.42), deep = paint('#c23121', 0.5), brass = new THREE.MeshStandardMaterial({ color: '#f2c14b', roughness: 0.25, metalness: 0.8 });
  const add = (parent: THREE.Object3D, material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); mesh.position.set(x, y, z); parent.add(mesh); return mesh;
  };
  add(group, white, 0.2, 3.1, 0.3, -1.02, 1.55, 0); add(group, white, 0.2, 3.1, 0.3, 1.02, 1.55, 0); add(group, white, 2.5, 0.24, 0.4, 0, 3.18, 0);
  add(group, white, 2.7, 0.16, 1.1, 0, 0.08, 0.35);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 2.95), new THREE.MeshBasicMaterial({ color: '#ffe9a8', toneMapped: false })); glow.position.set(0, 1.62, -0.1); group.add(glow);
  hinge.position.set(-0.92, 0.16, 0.04);
  add(hinge, red, 1.84, 2.9, 0.1, 0.92, 1.45, 0);
  for (const y of [0.78, 2.12]) for (const x of [0.5, 1.34]) add(hinge, deep, 0.6, 1.06, 0.03, x, y, 0.055);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), brass); knob.position.set(1.68, 1.42, 0.13); hinge.add(knob);
  group.add(hinge);
  for (const side of [-1, 1]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.5, 28), paint(PAINT.carrot, 0.7)); pot.position.set(side * 1.72, 0.25, 0.5); group.add(pot);
    for (let i = 0; i < 16; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8).scale(0.55, 1.9, 0.22), paint(i % 3 ? PAINT.green : '#4fae46', 0.55));
      const angle = i * 2.4, lean = 0.25 + (i / 16) * 0.75;
      leaf.position.set(side * 1.72 + Math.cos(angle) * lean * 0.36, 0.95 - lean * 0.22 + seeded(i) * 0.16, 0.5 + Math.sin(angle) * lean * 0.36);
      leaf.rotation.set(Math.sin(angle) * lean, 0, -Math.cos(angle) * lean);
      group.add(leaf);
    }
  }
  const mat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.04, 1.3), paint(PAINT.green, 0.95)); mat.position.set(0, 0.03, 1.85); group.add(mat);
  group.position.z = DOOR;
  return { group, hinge };
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = src; });
}

export function createAisleScene(canvas: HTMLCanvasElement, options: { still: boolean; onPick: (kind: ProduceKind) => void; onLand: () => void }) {
  const { still } = options;
  const small = canvas.clientWidth < 820;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  let ratio = Math.min(window.devicePixelRatio, small ? 1.75 : 1.5);
  renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(new RoomEnvironment(), 0.04);
  generator.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.62;
  scene.fog = new THREE.Fog('#ffe3b8', 9, 23);

  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 60);
  const sun = new THREE.DirectionalLight('#fff3dc', 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 4; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.015;
  Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 1, far: 12 });
  scene.add(sun, sun.target);

  const { group: aisle, crates } = buildAisle(small);
  const { group: door, hinge } = buildDoor();
  const plateCanvas = document.createElement('canvas'); plateCanvas.width = 1024; plateCanvas.height = 262;
  const plate = new THREE.CanvasTexture(plateCanvas); plate.colorSpace = THREE.SRGBColorSpace; plate.anisotropy = 8;
  const basket = buildBasket(plate);
  const shadow = softShadow(2.6, 1.9, 0.5);
  scene.add(buildFloor(), aisle, door, shadow, basket);

  const paintPlate = (image?: HTMLImageElement) => {
    const c = plateCanvas.getContext('2d')!;
    c.clearRect(0, 0, 1024, 262); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(6, 6, 1012, 250, 60); c.fill();
    if (image) c.drawImage(image, 72, 66, 880, 880 * 164 / 1225);
    plate.needsUpdate = true; wake();
  };

  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -13, 0) });
  world.allowSleep = true;
  (world.solver as CANNON.GSSolver).iterations = 12;
  world.defaultContactMaterial.friction = 0.5;
  world.defaultContactMaterial.restitution = 0.12;
  world.addBody(basketBody());

  const pieces: Piece[] = [], flights: Flight[] = [];
  const ground = new THREE.Color('#ffe3b8');
  let progress = 0, target = 0, running = false, frame = 0, last = 0, awake = 0, spawned = 0, sway = 0, swaySpeed = 0, squash = 0, squashSpeed = 0;
  let narrow = false, clock = 0, queue: Array<() => void> = [], queueTimer = 0, slow = 0, counted = 0, tossed = 0;
  let room: Room = { copy: [0.4, 0.4, 0.4, 0.4], tray: 0.82, floor: 0.95 };
  const pointer = new THREE.Vector2(), drift = new THREE.Vector2();
  const wake = (seconds = 0.6) => { awake = Math.max(awake, seconds); if (!running) draw(); };

  function mesh(kind: ProduceKind, scale: number) {
    const model = produce(kind, 0.6), piece = new THREE.Mesh(model.geometry, model.material);
    piece.castShadow = piece.receiveShadow = true;
    piece.scale.setScalar(scale);
    return piece;
  }

  function settle(kind: ProduceKind, piece: THREE.Mesh, at: THREE.Vector3, turn: THREE.Quaternion, size: number) {
    const body = new CANNON.Body({ mass: 0.5, linearDamping: 0.14, angularDamping: 0.5, sleepSpeedLimit: 0.3, sleepTimeLimit: 0.4 });
    produce(kind, 0.6).balls.forEach(([x, y, z, r]) => body.addShape(new CANNON.Sphere(r * size), new CANNON.Vec3(x * size, y * size, z * size)));
    body.position.set(at.x, at.y, at.z);
    body.quaternion.set(turn.x, turn.y, turn.z, turn.w);
    body.velocity.set(0, -2.6, 0);
    body.angularVelocity.set((seeded(spawned) - 0.5) * 5, 0, (seeded(spawned + 1) - 0.5) * 5);
    world.addBody(body);
    basket.add(piece);
    pieces.push({ mesh: piece, body });
    // A piece landing on a sleeping pile has to nudge it awake.
    pieces.forEach((other) => other.body.wakeUp());
  }

  /** The nearest crate of this kind that is properly on screen. */
  function source(kind: ProduceKind) {
    const wanted = camera.position.z - (small ? 6 : 5);
    const same = crates.filter((crate) => crate.kind === kind);
    return same.reduce((best, crate) => (Math.abs(crate.top.z - wanted) + Math.abs(crate.top.x) * 0.4 < Math.abs(best.top.z - wanted) + Math.abs(best.top.x) * 0.4 ? crate : best));
  }

  function launch(kind: ProduceKind, from?: Crate) {
    const n = spawned++, size = BASKET_SCALE[kind] * (0.93 + seeded(n) * 0.14);
    const entry = new THREE.Vector3((seeded(n + 3) - 0.5) * 0.66, HOLD.height + 0.5, (seeded(n + 4) - 0.5) * 0.3);
    const keep = pieces.length + flights.filter((flight) => flight.keep).length < MAX_PIECES;
    if (still) {
      if (!keep) return;
      settle(kind, mesh(kind, size), entry, new THREE.Quaternion().setFromEuler(new THREE.Euler(n, n * 2, n * 3)), size);
      for (let i = 0; i < 90; i++) world.step(1 / 60);
      return;
    }
    const crate = from ?? source(kind), piece = mesh(kind, shelves[kind].size);
    piece.castShadow = false;
    scene.add(piece);
    flights.push({
      mesh: piece, kind, entry, keep, size, age: 0,
      from: crate.top.clone().add(new THREE.Vector3((seeded(n + 5) - 0.5) * 0.3, 0, (seeded(n + 6) - 0.5) * 0.6)),
      turn: new THREE.Vector3((seeded(n + 7) - 0.5) * 9, (seeded(n + 8) - 0.5) * 6, -crate.side * 6),
      time: 0.78 + seeded(n + 9) * 0.16, height: 0.75 + seeded(n + 10) * 0.35,
    });
  }

  const toss = (kind: ProduceKind, count: number, from?: Crate) => {
    for (let i = 0; i < count; i++) if (still) launch(kind); else queue.push(() => launch(kind, from));
    wake(1.6);
  };

  const horizon = (at: number) => { const step = Math.min(2, Math.floor(at)); return lerp(room.copy[step], room.copy[step + 1], ease(at - step)); };
  const spot = new THREE.Vector3(), carried = new THREE.Vector3(), forward = new THREE.Vector3(0, 0, -1);

  /** Puts the horizon just under the copy, then sizes the basket to the space left. */
  function place(time: number) {
    const step = Math.min(2, Math.floor(progress)), z = lerp(STOPS[step], STOPS[step + 1], ease(progress - step));
    const stride = Math.sin(z * 2.1), height = lerp(2.45, narrow ? 3.85 : 2.05, ease(progress - 2)); // higher on phones, so the door stays below the copy
    drift.lerp(pointer, 0.06);
    camera.position.set(drift.x * 0.22 + Math.sin(z * 1.05) * 0.03, height + Math.abs(stride) * 0.035 - drift.y * 0.08, z);
    camera.rotation.set(0, -drift.x * 0.035, 0);

    const line = 1 - 2 * (horizon(progress) + 0.035);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9] = -line; // a lens shift, so shelves stay upright
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();

    const zoom = camera.projectionMatrix.elements[5], h = canvas.clientHeight || 1, w = canvas.clientWidth || 1;
    const trayGone = ease(progress * 1.8), floor = lerp(room.tray, room.floor, trayGone), base = 1 - 2 * floor;
    const space = (floor - (1 - line) / 2) * h;
    const wide = Math.min(w * 0.56, space * 1.18, 430);
    const reach = Math.min(1.72 * zoom * h / 2 / wide, 0.93 * zoom * camera.position.y / (line - base));
    carried.set(0, camera.position.y - (line - base) * reach / zoom, camera.position.z - reach - 0.4);
    carried.x += Math.sin(z * 1.05) * 0.05;
    // The last stretch: set it down on the mat.
    const down = ease((progress - 2.35) / 0.6);
    spot.set(0, 0.05, DOOR + 1.85);
    basket.position.lerpVectors(carried, spot, down);
    basket.position.y += Math.sin(down * Math.PI) * 0.35 + Math.sin(time * 1.6) * 0.008 * (1 - down);
    basket.rotation.set(sway * 0.6, lerp(-0.16, 0.24, ease(progress / 3)) + drift.x * 0.05, sway * 0.4 + stride * 0.012);
    basket.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    shadow.position.set(basket.position.x, down > 0.7 ? 0.06 : 0.012, basket.position.z);
    (shadow.material as THREE.MeshBasicMaterial).opacity = clamp01(1.15 - basket.position.y * 0.45);
    hinge.rotation.y = -ease((progress - 2.62) / 0.38) * 1.15;
    door.visible = progress > 1.7;

    sun.target.position.copy(basket.position).setY(basket.position.y + 0.4);
    sun.position.copy(sun.target.position).add(forward.set(-2.4, 5.2, 3.1));
  }

  const goal = new THREE.Vector3(), turn = new THREE.Quaternion(), euler = new THREE.Euler();
  function update(delta: number, time: number) {
    const before = progress;
    progress += (target - progress) * (still ? 1 : 1 - Math.exp(-delta * 6.5));
    if (Math.abs(target - progress) < 0.0004) progress = target;
    const pace = delta ? (progress - before) / delta : 0;

    if (!still) while (tossed < alongTheWay.length && progress >= alongTheWay[tossed][0]) { const kind = alongTheWay[tossed++][1]; queue.push(() => launch(kind)); }
    queueTimer -= delta;
    if (queue.length && queueTimer <= 0) { queue.shift()!(); queueTimer = 0.11; }

    swaySpeed += ((pace * 0.07 - sway) * 60 - swaySpeed * 8) * delta; sway += swaySpeed * delta;
    squashSpeed += (-squash * 420 - squashSpeed * 20) * delta; squash += squashSpeed * delta;
    place(time);
    basket.updateMatrixWorld(true);

    if (delta && !still && pieces.some(({ body }) => body.sleepState !== CANNON.Body.SLEEPING)) { world.step(1 / 60, delta, 3); awake = Math.max(awake, 0.2); }
    for (const { mesh: piece, body } of pieces) { piece.position.set(body.position.x, body.position.y, body.position.z); piece.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w); }

    for (let i = flights.length - 1; i >= 0; i--) {
      const flight = flights[i];
      flight.age += delta;
      const t = clamp01(flight.age / flight.time);
      basket.localToWorld(goal.copy(flight.entry));
      flight.mesh.position.lerpVectors(flight.from, goal, t * (0.55 + 0.45 * t));
      flight.mesh.position.y += Math.sin(Math.PI * t ** 0.85) * flight.height;
      flight.mesh.rotation.set(flight.turn.x * flight.age, flight.turn.y * flight.age, flight.turn.z * flight.age);
      flight.mesh.scale.setScalar(lerp(shelves[flight.kind].size, flight.size, t) * Math.min(1, t * 9 + 0.2));
      if (t < 1) continue;
      flights.splice(i, 1);
      squashSpeed += 0.55; swaySpeed += (seeded(spawned + i) - 0.5) * 0.5;
      options.onLand();
      if (!flight.keep) { scene.remove(flight.mesh); continue; }
      flight.mesh.castShadow = true;
      flight.mesh.scale.setScalar(flight.size);
      turn.setFromEuler(euler.copy(flight.mesh.rotation));
      settle(flight.kind, flight.mesh, flight.entry, turn, flight.size);
    }
  }

  function draw() { place(clock); renderer.render(scene, camera); }

  /** Steps the resolution down if this device can't keep up. */
  function watchSpeed(delta: number) {
    counted++; if (delta > 0.024) slow++;
    if (counted < 60) return;
    if (slow > 30 && ratio > 0.9) { ratio = Math.max(0.9, ratio * 0.8); renderer.setPixelRatio(ratio); size(); }
    counted = slow = 0;
  }

  function loop(now: number) {
    frame = requestAnimationFrame(loop);
    const gap = Math.max(0, now - last) / 1000, delta = Math.min(0.05, gap);
    last = Math.max(last, now);
    const moving = Math.abs(target - progress) > 0.0004 || flights.length || queue.length || Math.abs(pointer.x - drift.x) + Math.abs(pointer.y - drift.y) > 0.004 || Math.abs(sway) + Math.abs(swaySpeed) + Math.abs(squash) > 0.002;
    if (moving) awake = Math.max(awake, 0.3);
    if (awake <= 0) return; // nothing has moved, so the last picture still stands
    awake -= delta;
    if (gap < 0.2) watchSpeed(gap);
    clock += delta; // idle time doesn't count, so the bob never jumps
    update(delta, clock);
    renderer.render(scene, camera);
  }

  function size() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    narrow = width < 820 || width / height < 0.95;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Narrow screens get a wider lens, so both sides of the aisle stay in view.
    camera.fov = THREE.MathUtils.clamp(48 * Math.max(1, 1.18 / camera.aspect) ** 0.55, 48, 78);
    camera.updateProjectionMatrix();
  }

  const ray = new THREE.Raycaster(), ball = new THREE.Sphere(new THREE.Vector3(), 0.52), hit = new THREE.Vector3();
  function crateAt(clientX: number, clientY: number) {
    if (progress > 2.3) return null;
    const area = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((clientX - area.left) / area.width * 2 - 1, 1 - (clientY - area.top) / area.height * 2), camera);
    let found: Crate | null = null, nearest = 11;
    for (const crate of crates) {
      ball.center.copy(crate.top);
      if (!ray.ray.intersectSphere(ball, hit)) continue;
      const away = hit.distanceTo(camera.position);
      if (away < nearest) { nearest = away; found = crate; }
    }
    return found;
  }

  // Price cards stand in the front row, turned towards whoever is walking up.
  let cards: THREE.Group | null = null;
  function setLabels(labels: Label[]) {
    const font = getComputedStyle(document.body).fontFamily;
    if (cards) { scene.remove(cards); cards.traverse((item) => { if (item instanceof THREE.InstancedMesh) { (item.material as THREE.MeshBasicMaterial).map?.dispose(); (item.material as THREE.Material).dispose(); item.dispose(); } }); }
    cards = new THREE.Group();
    const dummy = new THREE.Object3D();
    for (const { kind, name, price } of labels) {
      const card = document.createElement('canvas'); card.width = 384; card.height = 232;
      const c = card.getContext('2d')!;
      c.fillStyle = '#fff'; c.beginPath(); c.roundRect(4, 4, 376, 224, 34); c.fill();
      c.fillStyle = PAINT.ink; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `700 62px ${font}`; c.fillText(name, 192, 68, 340);
      c.fillStyle = PAINT.red; c.font = `800 104px ${font}`; c.fillText(price, 192, 160, 340);
      const map = new THREE.CanvasTexture(card); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
      const same = crates.filter((crate) => crate.kind === kind && Math.abs(crate.top.x) < AISLE + 0.9);
      const sheet = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.44, 0.266), new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.4, toneMapped: false }), same.length);
      same.forEach((crate, i) => {
        dummy.position.set(-crate.side * (CRATE.depth / 2 + 0.17), CRATE.height + 0.05, CRATE.length * 0.22).applyMatrix4(crate.matrix);
        dummy.rotation.set(-0.12, -crate.side * 0.62, 0);
        dummy.updateMatrix(); sheet.setMatrixAt(i, dummy.matrix);
      });
      sheet.frustumCulled = false;
      cards.add(sheet);
    }
    scene.add(cards);
    wake();
  }

  size();
  paintPlate();
  loadImage('/brand/logo.svg').then(paintPlate, () => {});

  return {
    toss,
    setLabels,
    /** Lets a tap on a crate work like the button for the same thing. */
    pick(clientX: number, clientY: number) { const crate = crateAt(clientX, clientY); if (crate) { options.onPick(crate.kind); toss(crate.kind, crate.kind === 'melon' ? 1 : 2, crate); } },
    overCrate: (clientX: number, clientY: number) => Boolean(crateAt(clientX, clientY)),
    setGround(color: string) { ground.set(color); scene.fog!.color.copy(ground); },
    setProgress(value: number) { target = value; },
    setPointer(x: number, y: number) { pointer.set(x, y); },
    setRunning(next: boolean) {
      if (still || next === running) return;
      running = next;
      cancelAnimationFrame(frame);
      if (running) { last = performance.now(); awake = 1; frame = requestAnimationFrame(loop); }
    },
    resize(next: Room) { room = next; size(); if (still) update(0, 0); wake(); },
    /** For visitors without motion: one finished picture. */
    refresh() { update(0, 0); renderer.render(scene, camera); },
    dispose() {
      queue = [];
      cancelAnimationFrame(frame);
      environment.dispose();
      renderer.dispose();
    },
  };
}

export type AisleScene = ReturnType<typeof createAisleScene>;
