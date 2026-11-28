// Chunked range downloader for elibrary books whose long TLS streams get cut
// mid-transfer by a middlebox. Fetches explicit `Range` chunks (fresh connection
// each), verifies each chunk, concatenates, then sanity-checks the PDF.
// Usage: node scripts/download-elibrary-chunked.mjs <bookId> <destName> [chunkMB]
import { openSync, closeSync, writeSync, readFileSync, existsSync, statSync, unlinkSync } from 'node:fs';

const origin = 'https://elibrary.moe.edu.kw';
const [id, dest, chunkMbArg] = process.argv.slice(2);
if (!id || !dest) {
  console.error('usage: node scripts/download-elibrary-chunked.mjs <bookId> <dest> [chunkMB]');
  process.exit(1);
}
const CHUNK = (Number(chunkMbArg) || 10) * 1024 * 1024;
const part = `${dest}.chunks`;

async function totalSize() {
  const res = await fetch(`${origin}/api/File/preview/book/${id}`, { headers: { range: 'bytes=0-0' } });
  if (res.status !== 206) throw new Error(`no range support (HTTP ${res.status})`);
  const cr = res.headers.get('content-range') ?? '';
  const m = cr.match(/\/(\d+)$/);
  if (!m) throw new Error(`no total in content-range: ${cr}`);
  return Number(m[1]);
}

async function fetchChunk(start, end, attempts = 6) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetch(`${origin}/api/File/preview/book/${id}`, { headers: { range: `bytes=${start}-${end}` } });
      if (res.status !== 206) throw new Error(`HTTP ${res.status} for range ${start}-${end}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length !== end - start + 1) throw new Error(`short chunk: got ${buf.length}, want ${end - start + 1}`);
      return buf;
    } catch (error) {
      console.error(`  chunk ${start}-${end} attempt ${attempt} failed: ${String(error).slice(0, 120)}`);
      if (attempt === attempts) throw error;
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
}

const total = await totalSize();
console.log(`book ${id}: ${total} bytes total, ${(total / 1048576).toFixed(1)}MB, chunk ${CHUNK / 1048576}MB`);

// Resume support: count completed chunks in the .chunks dir.
import { mkdirSync, readdirSync } from 'node:fs';
mkdirSync(part, { recursive: true });
const have = new Map();
for (const f of readdirSync(part)) {
  const m = f.match(/^(\d+)-(\d+)\.bin$/);
  if (m) {
    const [, s, e] = m.map(Number);
    const size = statSync(`${part}/${f}`).size;
    if (size === e - s + 1) have.set(s, e);
  }
}

let done = 0;
for (let start = 0; start < total; start += CHUNK) {
  const end = Math.min(start + CHUNK, total) - 1;
  const file = `${part}/${start}-${end}.bin`;
  if (have.has(start)) {
    done += end - start + 1;
    continue;
  }
  const buf = await fetchChunk(start, end);
  const fd = openSync(file, 'w');
  writeSync(fd, buf);
  closeSync(fd);
  done += buf.length;
  process.stdout.write(`\r  ${done}/${total} (${((done / total) * 100).toFixed(0)}%)`);
}
console.log('');

// Concatenate: stitch whatever contiguous chunks exist (resume may mix sizes).
const chunks = readdirSync(part)
  .map((f) => {
    const m = f.match(/^(\d+)-(\d+)\.bin$/);
    return m ? { start: Number(m[1]), end: Number(m[2]), file: `${part}/${f}` } : null;
  })
  .filter(Boolean)
  .sort((a, b) => a.start - b.start);
const out = openSync(dest, 'w');
{
  // Greedy stitch: at each cursor take the chunk starting there with the largest
  // end, so overlapping chunks (mixed resume sizes) never produce a gap.
  let cursor = 0;
  while (cursor < total) {
    const candidates = chunks.filter((c) => c.start === cursor);
    if (!candidates.length) throw new Error(`coverage gap at byte ${cursor}`);
    const best = candidates.reduce((a, b) => (b.end > a.end ? b : a));
    writeSync(out, readFileSync(best.file));
    cursor = best.end + 1;
  }
}
closeSync(out);

// Sanity check: %PDF header and no obviously truncated tail.
const head = readFileSync(dest).subarray(0, 5);
if (!head.equals(Buffer.from('%PDF-'))) {
  console.error('FAIL: not a PDF');
  process.exit(1);
}
if (statSync(dest).size !== total) {
  console.error(`FAIL: size mismatch ${statSync(dest).size} != ${total}`);
  process.exit(1);
}
console.log(`OK: ${dest} (${statSync(dest).size} bytes)`);
