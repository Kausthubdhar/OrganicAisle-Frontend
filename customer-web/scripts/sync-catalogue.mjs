// Builds the website's bundled catalogue snapshot and web-sized photos from the
// backend demo seed. The live API stays the source of truth; the snapshot is
// only shown when that API cannot be reached.
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const web = dirname(dirname(fileURLToPath(import.meta.url)));
const backend = join(web, '..', 'backend');
const sourcePhotos = join(backend, 'public', 'product-images');
const outputPhotos = join(web, 'public', 'products');
const slug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const units = {
  kg: '1 kg', '1kg': '1 kg', '5kg': '5 kg', '500gms': '500 g', '200g': '200 g', '250g': '250 g',
  pc: '1 piece', '3pcs': '3 pieces', '5pcs': '5 pieces', bunch: '1 bunch', pack: '1 pack',
};

const seed = await readFile(join(backend, 'scripts', 'seed-parampara-demo.mjs'), 'utf8');
const block = /const catalogue = `([\s\S]+?)`;/.exec(seed)?.[1];
if (!block) throw new Error('Could not find the catalogue block in the backend demo seed.');

await mkdir(outputPhotos, { recursive: true });
const photos = (await readdir(sourcePhotos)).filter((name) => name.endsWith('.jpg'));
const tones = {};
const queue = [...photos];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let name = queue.pop(); name; name = queue.pop()) {
    const key = name.replace(/\.jpg$/, '');
    const input = join(sourcePhotos, name);
    const output = join(outputPhotos, `${key}.webp`);
    const fresh = await stat(output).then(async (made) => made.mtimeMs > (await stat(input)).mtimeMs, () => false);
    if (!fresh) await sharp(input).rotate().resize(960, 960, { fit: 'cover', position: 'attention' }).webp({ quality: 74 }).toFile(output);
    const { dominant } = await sharp(output).stats();
    tones[key] = `#${[dominant.r, dominant.g, dominant.b].map((part) => part.toString(16).padStart(2, '0')).join('')}`;
  }
}));

let category = '';
const products = block.trim().split('\n').flatMap((line) => {
  if (line.startsWith('# ')) { category = line.slice(2); return []; }
  const match = /^(.+)\|(\d+) \/ (.+)$/.exec(line);
  const unit = match && units[match[3].replace(/\s*\(.*$/, '').trim().toLowerCase()];
  if (!match || !unit) throw new Error(`Invalid catalogue line: ${line}`);
  const key = slug(match[1]);
  return [{
    id: `parampara-${key}-${slug(unit)}`, name: match[1], sourceLabel: 'Verified local source', price: Number(match[2]),
    unit, category, imagePath: tones[key] ? `/api/v1/product-images/${key}.jpg` : null, stock: 'In stock', available: true,
  }];
});

await mkdir(join(web, 'src', 'data'), { recursive: true });
await writeFile(join(web, 'src', 'data', 'catalogue.json'), `${JSON.stringify(products, null, 1)}\n`);
await writeFile(join(web, 'src', 'data', 'photos.json'), `${JSON.stringify(Object.fromEntries(Object.entries(tones).sort()), null, 1)}\n`);
console.log(`${products.length} products, ${photos.length} photos. Without a photo: ${products.filter((item) => !item.imagePath).map((item) => item.name).join(', ')}`);
