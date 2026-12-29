import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type ProduceKind = 'tomato' | 'brinjal' | 'mango' | 'onion' | 'carrot' | 'chilli' | 'capsicum' | 'melon';
type Ball = [x: number, y: number, z: number, radius: number];
export type ProduceModel = { geometry: THREE.BufferGeometry; material: THREE.Material; balls: Ball[]; long: boolean };

const TAU = Math.PI * 2;
const mix = (from: string, to: string, amount: number) => new THREE.Color(from).lerp(new THREE.Color(to), THREE.MathUtils.clamp(amount, 0, 1));
const wobble = (a: number, b: number, c: number) => (Math.sin(a * 3.1 + c) + Math.sin(b * 5.3 + a * 1.7 + c * 2) + Math.sin((a + b) * 9.7 + c * 3)) / 3;

type Skin = {
  /** v runs 0 at the bottom to 1 at the top. */
  radius: (v: number, angle: number) => number;
  height: (v: number, angle: number) => number;
  color: (v: number, angle: number) => THREE.Color;
  bend?: (point: THREE.Vector3) => void;
  around?: number;
  up?: number;
};

/** 1 is close-up quality. The shelves hold hundreds of pieces, so they use a much coarser cut. */
let detail = 1;
const cut = (segments: number, least: number) => Math.max(least, Math.round(segments * detail));

/** Builds a closed, vertex-coloured skin by sweeping a profile around the y axis. */
function skin({ radius, height, color, bend, around: aroundFull = 48, up: upFull = 36 }: Skin) {
  const around = cut(aroundFull, 4), up = cut(upFull, 4);
  const position: number[] = [], colors: number[] = [], index: number[] = [];
  const point = new THREE.Vector3();
  for (let i = 0; i <= up; i++) for (let j = 0; j <= around; j++) {
    const v = i / up, angle = (j % around) / around * TAU;
    const r = radius(v, angle);
    point.set(Math.cos(angle) * r, height(v, angle), Math.sin(angle) * r);
    bend?.(point);
    position.push(point.x, point.y, point.z);
    const c = color(v, angle);
    colors.push(c.r, c.g, c.b);
  }
  const row = around + 1;
  for (let i = 0; i < up; i++) for (let j = 0; j < around; j++) {
    const a = i * row + j, b = a + row;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // The first and last columns share positions, so they must share normals too.
  const normal = geometry.getAttribute('normal');
  for (let i = 0; i <= up; i++) {
    const first = i * row, last = first + around;
    point.set(normal.getX(first) + normal.getX(last), normal.getY(first) + normal.getY(last), normal.getZ(first) + normal.getZ(last)).normalize();
    normal.setXYZ(first, point.x, point.y, point.z);
    normal.setXYZ(last, point.x, point.y, point.z);
  }
  return geometry;
}

function stem(height: number, r: number, y: number, from = '#5a7a2e', to = '#8a7a45') {
  return skin({
    around: 8, up: 6,
    radius: (v) => (v === 0 || v === 1 ? 0 : r * (1.25 - v * 0.4)),
    height: (v) => y + v * height,
    color: (v) => mix(from, to, v),
    bend: (p) => { p.x += (p.y - y) ** 2 * 0.9; },
  });
}

/** The green star that sits on top of tomatoes and brinjals. */
function calyx(leaves: number, length: number, width: number, y: number, droop: number, color: string) {
  const parts = Array.from({ length: leaves }, (_, leaf) => {
    const geometry = skin({
      around: 8, up: 10,
      radius: (v, a) => Math.sin(Math.PI * Math.min(0.98, v * 0.85 + 0.12)) * width * (0.35 + 0.65 * Math.abs(Math.cos(a))) * (v === 0 || v === 1 ? 0 : 1),
      height: (v) => v * length,
      color: (v) => mix(color, '#9db45a', v * 0.35),
    });
    geometry.rotateX(Math.PI / 2);
    geometry.scale(1, 0.28, 1);
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const z = position.getZ(i);
      position.setY(i, position.getY(i) + y - droop * z * z / length + 0.02 * Math.sin(z * 18));
    }
    geometry.computeVertexNormals();
    geometry.rotateY(leaf / leaves * TAU + (leaf % 2) * 0.12);
    return geometry;
  });
  return parts;
}

const glossy = (roughness: number, clearcoat: number) => new THREE.MeshPhysicalMaterial({
  vertexColors: true, roughness, clearcoat, clearcoatRoughness: 0.18, side: THREE.DoubleSide,
});

const builders: Record<ProduceKind, () => ProduceModel> = {
  tomato: () => ({
    geometry: mergeGeometries([
      skin({
        radius: (v, a) => Math.sin(Math.PI * v) ** 0.82 * 0.38 * (1 + 0.035 * Math.cos(a * 5) * v),
        height: (v) => { const r = Math.sin(Math.PI * v); return -Math.cos(Math.PI * v) * 0.31 - (v > 0.5 ? 0.1 * Math.exp(-((r / 0.32) ** 2)) : 0); },
        color: (v, a) => mix('#c81f12', '#e8562a', 0.35 + wobble(a, v * 4, 1) * 0.35 + Math.max(0, v - 0.75) * 1.5),
      }),
      ...calyx(5, 0.26, 0.05, 0.245, 0.35, '#3f6b22'),
      stem(0.14, 0.026, 0.22),
    ]),
    material: glossy(0.28, 0.7), balls: [[0, 0, 0, 0.385]], long: false,
  }),
  brinjal: () => ({
    geometry: mergeGeometries([
      skin({
        radius: (v) => Math.sin(Math.PI * v ** 0.86) ** 0.72 * 0.4 * (1 - v * 0.22),
        height: (v) => -Math.cos(Math.PI * v) * 0.48,
        color: (v, a) => mix('#2f0b3a', '#7d2a86', 0.2 + wobble(a, v * 3, 2) * 0.22 + Math.max(0, v - 0.7) * 0.9),
      }),
      ...calyx(5, 0.33, 0.085, 0.47, 1.5, '#55782f'),
      stem(0.3, 0.045, 0.44, '#4f7430', '#7a8a4a'),
    ]),
    material: glossy(0.2, 1), balls: [[0, -0.1, 0, 0.385], [0, 0.17, 0, 0.32], [0.05, 0.62, 0, 0.1]], long: false,
  }),
  mango: () => ({
    geometry: mergeGeometries([
      skin({
        radius: (v, a) => Math.sin(Math.PI * v) ** 0.78 * 0.38 * (1 + 0.06 * Math.cos(a)) * (1 + 0.14 * v),
        height: (v) => -Math.cos(Math.PI * v) * 0.54,
        color: (v, a) => {
          const base = mix('#e79a12', '#f6c02c', 0.5 + wobble(a, v * 3, 3) * 0.5);
          base.lerp(new THREE.Color('#d4472b'), THREE.MathUtils.clamp((v - 0.45) * 1.5, 0, 0.75) * Math.max(0, Math.cos(a - 0.6)));
          return base.lerp(new THREE.Color('#7f9a34'), Math.max(0, wobble(a + 2, v * 5, 7) - 0.15) * 0.8);
        },
        bend: (p) => { p.z *= 0.84; p.x += 0.16 * (p.y - 0.1) ** 2; },
      }),
      stem(0.07, 0.025, 0.51, '#6b5a35', '#6b5a35'),
    ]),
    material: glossy(0.42, 0.25), balls: [[0.02, -0.19, 0, 0.35], [0.01, 0.14, 0, 0.39]], long: false,
  }),
  onion: () => ({
    geometry: skin({
      around: 72, up: 44,
      radius: (v, a) => (v < 0.72 ? Math.sin(Math.PI * v / 0.76) ** 0.8 * 0.37 : 0.37 * Math.sin(Math.PI * 0.72 / 0.76) ** 0.8 * Math.max(0, 1 - ((v - 0.72) / 0.28) ** 0.55 * 0.94)) * (1 + 0.008 * Math.cos(a * 18)) * (v === 1 ? 0 : 1),
      height: (v) => (v < 0.72 ? -Math.cos(Math.PI * v / 0.76) * 0.31 : 0.305 + ((v - 0.72) / 0.28) ** 1.5 * 0.26),
      color: (v, a) => mix(v > 0.86 ? '#c08a5a' : '#8d1f4c', '#d77a9a', 0.22 + 0.3 * Math.max(0, Math.cos(a * 18)) + (v < 0.1 ? 0.6 : 0) + wobble(a, v * 2, 4) * 0.18),
    }),
    material: glossy(0.36, 0.45), balls: [[0, 0, 0, 0.375]], long: false,
  }),
  carrot: () => ({
    geometry: mergeGeometries([
      skin({
        up: 70,
        radius: (v, a) => (v === 1 ? 0 : 0.185 * v ** 0.55 * (v > 0.94 ? Math.sqrt(1 - ((v - 0.94) / 0.062) ** 2) : 1) * (1 - 0.03 * Math.max(0, Math.sin(v * 70 + Math.sin(a) * 2)) ** 6)),
        height: (v) => -0.68 + v * 1.3,
        color: (v, a) => mix('#e8631a', '#f58a35', 0.4 + wobble(a, v * 6, 5) * 0.4 - Math.max(0, Math.sin(v * 70 + Math.sin(a) * 2)) ** 8 * 0.6),
        bend: (p) => { p.x += 0.07 * Math.sin(p.y * 2.4); },
      }),
      ...[0, 1, 2, 3].map((i) => { const g = stem(0.24 + i * 0.04, 0.022, 0.58, '#4d7a26', '#7ba63c'); g.rotateY(i * 1.6); return g; }),
    ]),
    material: glossy(0.5, 0.15), balls: [[-0.05, -0.42, 0, 0.1], [-0.03, -0.18, 0, 0.13], [0, 0.06, 0, 0.15], [0.04, 0.28, 0, 0.17], [0.06, 0.48, 0, 0.17], [0.06, 0.78, 0, 0.07]], long: true,
  }),
  chilli: () => ({
    geometry: mergeGeometries([
      skin({
        around: 20, up: 40,
        radius: (v, a) => (v === 1 ? 0 : 0.085 * Math.min(1, v * 2.2) ** 0.7 * (v > 0.93 ? Math.sqrt(1 - ((v - 0.93) / 0.071) ** 2) : 1) * (1 + 0.05 * Math.cos(a * 3 + v * 6))),
        height: (v) => -0.52 + v * 0.95,
        color: (v, a) => mix('#2d6b12', '#74a82a', 0.3 + wobble(a, v * 5, 6) * 0.35),
        bend: (p) => { p.x += 0.34 * (p.y - 0.1) ** 2; },
      }),
      (() => { const g = stem(0.24, 0.022, 0.4, '#5d8a2c', '#7f9a45'); g.translate(0.03, 0, 0); return g; })(),
    ]),
    material: glossy(0.22, 0.9), balls: [[0.1, -0.42, 0, 0.055], [0.03, -0.2, 0, 0.085], [0, 0.03, 0, 0.09], [0.01, 0.25, 0, 0.09], [0.05, 0.42, 0, 0.07], [0.07, 0.6, 0, 0.05]], long: true,
  }),
  capsicum: () => ({
    geometry: mergeGeometries([
      skin({
        around: 64,
        radius: (v, a) => Math.sin(Math.PI * v) ** 0.6 * 0.38 * (1 + 0.085 * Math.cos(a * 4)) * (0.88 + 0.16 * v),
        height: (v, a) => { const r = Math.sin(Math.PI * v); return -Math.cos(Math.PI * v) * 0.4 + (v > 0.5 ? -1 : 0.6) * 0.13 * Math.exp(-((r / 0.42) ** 2)) + 0.02 * Math.cos(a * 4) * (v > 0.5 ? 1 : -1); },
        color: (v, a) => mix('#1d5a14', '#4c9427', 0.35 + 0.18 * Math.cos(a * 4) + wobble(a, v * 3, 8) * 0.25),
      }),
      stem(0.26, 0.05, 0.22, '#5c8a34', '#86a04c'),
    ]),
    material: glossy(0.16, 1), balls: [[0, 0, 0, 0.41], [0.03, 0.42, 0, 0.09]], long: false,
  }),
  melon: () => ({
    geometry: mergeGeometries([
      skin({
        around: 72,
        radius: (v) => Math.sin(Math.PI * v) ** 0.9 * 0.4,
        height: (v) => -Math.cos(Math.PI * v) * 0.43,
        color: (v, a) => mix('#2f8f3c', '#12401f', 0.5 + 0.9 * Math.sin(a * 9 + Math.sin(v * 26) * 0.45 + Math.sin(v * 61) * 0.2)),
      }),
      stem(0.1, 0.03, 0.4, '#7a7a3a', '#8a7a45'),
    ]),
    material: glossy(0.3, 0.6), balls: [[0, 0, 0, 0.415]], long: false,
  }),
};

const cache = new Map<string, ProduceModel>();
export function produce(kind: ProduceKind, quality = 1) {
  const key = `${kind}:${quality}`;
  detail = quality;
  const model = cache.get(key) ?? builders[kind]();
  detail = 1;
  cache.set(key, model);
  return model;
}
