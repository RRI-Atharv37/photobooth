import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const wasmSource = path.join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const wasmTarget = path.join(root, 'public', 'mediapipe', 'wasm');
const modelDir = path.join(root, 'public', 'models');

const base = 'https://storage.googleapis.com/mediapipe-models';
const models = [
  {
    file: 'face_landmarker.task',
    url: `${base}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
    sha256: '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff',
  },
  {
    file: 'selfie_segmenter_landscape.tflite',
    url: `${base}/image_segmenter/selfie_segmenter_landscape/float16/latest/selfie_segmenter_landscape.tflite`,
    sha256: '490e9ea734313e0de10fa0cd9e3c6133e36ea4db2b7a49bde9ef019f72796b8e',
  },
  {
    file: 'selfie_multiclass_256x256.tflite',
    url: `${base}/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite`,
    sha256: 'c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0',
  },
];

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function existingHash(target) {
  try {
    return sha256(await readFile(target));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

await cp(wasmSource, wasmTarget, { recursive: true });
console.log(`wasm copied to ${path.relative(root, wasmTarget)}`);

await mkdir(modelDir, { recursive: true });
let failed = false;
for (const model of models) {
  const target = path.join(modelDir, model.file);
  if ((await existingHash(target)) === model.sha256) {
    console.log(`${model.file}: up to date`);
    continue;
  }
  const response = await fetch(model.url);
  if (!response.ok) {
    console.error(`${model.file}: download failed (${response.status})`);
    failed = true;
    continue;
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  const actual = sha256(bytes);
  if (actual !== model.sha256) {
    console.error(`${model.file}: hash mismatch, got ${actual}`);
    failed = true;
    continue;
  }
  await writeFile(target, bytes);
  console.log(`${model.file}: downloaded`);
}
process.exit(failed ? 1 : 0);
