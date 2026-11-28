// Cherry-pick downloader for specific elibrary book IDs, with streaming + retries.
// Usage: node scripts/download-elibrary-books.mjs --out ./downloads/moe-recheck --ids 5158,5159,5160
import { createWriteStream, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

const origin = 'https://elibrary.moe.edu.kw';

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

const outDir = arg('out', './downloads/moe-recheck');
const ids = arg('ids', '').split(',').map(Number).filter(Boolean);
const scopes = {
  5158: { grade: 'grade-12', term: 1, subject: 'تقنية المعلومات' },
  5159: { grade: 'grade-12', term: 1, subject: 'الفلسفة' },
  5160: { grade: 'grade-12', term: 1, subject: 'قضايا البيئة والتنمية المعاصرة' },
};

const safeName = (v) =>
  String(v ?? 'r').normalize('NFKC').replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 100) || 'resource';

async function download(id, dest, attempts = 5) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetch(`${origin}/api/File/preview/book/${id}`, { redirect: 'follow' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (id === 5158 && existsSync(dest) && statSync(dest).size > 1024 && attempt === 1) return 'already';
      const file = createWriteStream(dest);
      let bytes = 0;
      const hash = createHash('sha256');
      for await (const chunk of res.body) {
        bytes += chunk.length;
        hash.update(chunk);
        if (!file.write(chunk)) await new Promise((r) => file.once('drain', r));
      }
      await new Promise((r) => file.end(r));
      if (bytes < 1024 || bytes > 300 * 1024 * 1024) throw new Error(`implausible size ${bytes}`);
      const head = Buffer.alloc(5);
      const fd = statSync(dest);
      void fd;
      const { openSync, readSync, closeSync } = await import('node:fs');
      const h = openSync(dest, 'r');
      readSync(h, head, 0, 5, 0);
      closeSync(h);
      if (!head.equals(Buffer.from('%PDF-'))) throw new Error('not a PDF');
      console.log(`downloaded ${id}: ${(bytes / 1048576).toFixed(1)}MB sha256=${hash.digest('hex').slice(0, 16)}…`);
      return 'ok';
    } catch (error) {
      console.error(`attempt ${attempt} for ${id} failed: ${String(error)}`);
      if (attempt === attempts) throw error;
      await new Promise((r) => setTimeout(r, 3000 * attempt));
    }
  }
}

for (const id of ids) {
  const s = scopes[id] ?? { grade: 'unknown', term: 0, subject: 'unknown' };
  const dest = path.join(outDir, `${s.grade}-term-${s.term}-${safeName(s.subject)}-book-${id}.pdf`);
  if (existsSync(dest) && statSync(dest).size > 1024) {
    console.log(`already present: ${dest}`);
    continue;
  }
  await download(id, dest);
}
