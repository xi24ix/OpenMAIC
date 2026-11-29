#!/usr/bin/env node
// Split a corpus bundle into fixed-size parts for the bootstrap transfer.
// Produces <out-dir>/<basename>.001, .002, ... (300 MiB by default, the same
// boundary size as the corpus5/v5 parts) plus a sha256s.txt with one digest
// per line, in part order. Streams the file; never holds a part in memory.
//
// Usage:
//   node scripts/split-bundle.mjs <file> <out-dir> [--part-size BYTES] [--force]
//
// Prints a JSON summary: {parts, bytes, sha256s: [...], wholeSha256, partSha256sEnv}
// where partSha256sEnv is the comma-joined digest list for
// KB_BOOTSTRAP_PART_SHA256S and wholeSha256 is the digest of the unsplit file
// (must equal the digest printed by scripts/bundle-corpus.py).
import { createReadStream, createWriteStream, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

const DEFAULT_PART_SIZE = 300 * 1024 * 1024; // 314,572,800 bytes

const argv = process.argv.slice(2);
const [file, outDir] = argv.filter((value) => !value.startsWith('--'));
const flags = argv.filter((value) => value.startsWith('--'));
const force = flags.includes('--force');
const sizeFlag = flags.indexOf('--part-size');
let partSize = DEFAULT_PART_SIZE;
if (sizeFlag !== -1) {
  const value = flags[sizeFlag].split('=')[1] ?? argv[argv.indexOf('--part-size') + 1];
  if (!value || !Number.isInteger(Number(value)) || Number(value) <= 0) {
    console.error('--part-size needs a positive integer byte count');
    process.exit(1);
  }
  partSize = Number(value);
}
if (!file || !outDir) {
  console.error('usage: node scripts/split-bundle.mjs <file> <out-dir> [--part-size BYTES] [--force]');
  process.exit(1);
}

const source = path.resolve(file);
const base = path.basename(source);
mkdirSync(outDir, { recursive: true });
if (!force) {
  const existing = readdirSync(outDir);
  if (existing.some((name) => name.startsWith(`${base}.`))) {
    console.error(`refusing to overwrite existing parts for ${base} in ${outDir} (pass --force)`);
    process.exit(1);
  }
}

const wholeDigest = createHash('sha256');
const digests = [];
let output = null;
let outputName = '';
let partDigest = null;
let written = 0;
let parts = 0;
let bytes = 0;

const drain = (stream) => new Promise((resolve, reject) => {
  if (!stream.writableNeedDrain) { resolve(); return; }
  stream.once('drain', resolve);
  stream.once('error', reject);
});
const finishPart = () => new Promise((resolve, reject) => {
  if (!output) { resolve(); return; }
  output.end(() => { digests.push(partDigest.digest('hex')); resolve(); });
  output.on('error', reject);
});
const roll = () => {
  parts += 1;
  outputName = `${base}.${String(parts).padStart(3, '0')}`;
  output = createWriteStream(path.join(outDir, outputName), { flags: 'wx' });
  partDigest = createHash('sha256');
  written = 0;
};

try {
  roll();
  const readStream = createReadStream(source, { highWaterMark: 1 << 20 });
  for await (const chunk of readStream) {
    wholeDigest.update(chunk);
    bytes += chunk.length;
    let offset = 0;
    while (offset < chunk.length) {
      if (written === partSize) { await finishPart(); roll(); }
      const take = Math.min(chunk.length - offset, partSize - written);
      const slice = chunk.subarray(offset, offset + take);
      if (!output.write(slice)) await drain(output);
      partDigest.update(slice);
      written += take;
      offset += take;
    }
  }
  await finishPart();
} catch (error) {
  if (output) output.destroy();
  throw error;
}

const sha256s = digests.join('\n') + '\n';
writeFileSync(path.join(outDir, 'sha256s.txt'), sha256s, { flag: 'wx' });
console.log(JSON.stringify({
  parts,
  bytes,
  sha256s: digests,
  wholeSha256: wholeDigest.digest('hex'),
  partSha256sEnv: digests.join(','),
}));
