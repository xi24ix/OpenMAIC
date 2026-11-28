#!/usr/bin/env node
/**
 * Builds Alostad's sample lessons into the persisted documents the workspace
 * seeds into every new library: each `content/sample-lessons/<slug>/lesson.mjs`
 * becomes `public/sample-lessons/<slug>/ar.json`, and
 * `public/sample-lessons/index.json` lists every built lesson (the seed's
 * manifest, see `lib/workbench/guide-course.ts`).
 *
 * The lessons are authored, not generated; the format and the kit are in
 * `content/sample-lessons/README.md`.
 *
 *   node scripts/build-sample-lesson.mjs [slug…] [--allow-silent]
 *
 * Fails when a lesson has more scenes than its `maxScenes`, or when a spoken
 * line has no mp3 yet (run `scripts/sample-lessons/synthesize-audio.mjs`
 * first, or pass `--allow-silent`). Run after `pnpm build:packages`.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  buildLesson,
  lessonSlugs,
  loadDefinition,
  manifestEntry,
  missingAudio,
  PUBLIC,
} from './sample-lessons/kit.mjs';

/** The guide course: first in the manifest. */
const FIRST = 'ohm-law';
/** The manifest position of a lesson whose definition sets no `order`. */
const DEFAULT_ORDER = 100;

const args = process.argv.slice(2);
const allowSilent = args.includes('--allow-silent');
const requested = args.filter((arg) => !arg.startsWith('--'));
const all = lessonSlugs();
const slugs = requested.length > 0 ? requested : all;

let failed = false;
for (const slug of slugs) {
  const { document, lines } = await buildLesson(slug);
  const missing = missingAudio(slug, lines);
  if (missing.length > 0 && !allowSilent) {
    console.error(
      `[sample-lesson] ${slug}: ${missing.length} of ${lines.length} spoken lines have no audio — run node scripts/sample-lessons/synthesize-audio.mjs ${slug} (or pass --allow-silent)`,
    );
    failed = true;
    continue;
  }
  const out = join(PUBLIC, slug);
  mkdirSync(out, { recursive: true });
  const json = JSON.stringify(document);
  writeFileSync(join(out, 'ar.json'), `${json}\n`);
  console.log(
    `[sample-lesson] ${slug}: ${document.scenes.length} scenes, ${lines.length} spoken lines${missing.length ? ` (${missing.length} silent)` : ''} → public/sample-lessons/${slug}/ar.json (${(Buffer.byteLength(json) / 1024).toFixed(0)} KiB)`,
  );
}

// The manifest lists every lesson that has a built document, sorted by each
// definition's `order` (then slug); the guide comes first whatever its order.
const entries = [];
for (const slug of all) {
  if (!existsSync(join(PUBLIC, slug, 'ar.json'))) continue;
  const definition = await loadDefinition(slug);
  entries.push({
    ...manifestEntry(definition),
    order: slug === FIRST ? -Infinity : (definition.order ?? DEFAULT_ORDER),
  });
}
entries.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
const manifest = `${JSON.stringify(
  { lessons: entries.map(({ order: _order, ...entry }) => entry) },
  null,
  2,
)}\n`;
const manifestPath = join(PUBLIC, 'index.json');
if (!existsSync(manifestPath) || readFileSync(manifestPath, 'utf8') !== manifest) {
  writeFileSync(manifestPath, manifest);
}
console.log(`[sample-lesson] index.json: ${entries.map((entry) => entry.slug).join(', ')}`);

if (failed) process.exit(1);
