#!/usr/bin/env node
/**
 * Voices the sample lessons: every spoken line (speech actions and podcast
 * turns) of `content/sample-lessons/<slug>/lesson.mjs` that has no mp3 yet is
 * synthesized with Fish Audio and saved to
 * `public/sample-lessons/<slug>/audio/<hash>.mp3` (the name the build stamps on
 * the line, see `kit.mjs`). Lines that already have a file are skipped, so a
 * rerun costs nothing.
 *
 *   node scripts/sample-lessons/synthesize-audio.mjs [slug…] [--dry-run]
 *
 * Keys: `FISH_API_KEY` (or `TTS_FISH_API_KEY`) and `FISH_VOICE_ID` from the
 * environment, `.env.local` or `.env` (this checkout's or the main
 * checkout's). Key values are never printed. Only the free model
 * (`s2.1-pro-free`) is used; a refusal stops the run instead of falling back
 * to a paid one.
 */
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { buildLesson, lessonSlugs, missingAudio, PUBLIC, sampleEnv } from './kit.mjs';

const MODEL = 's2.1-pro-free';
const BASE_URL = 'https://api.fish.audio/v1';
/** Pause between requests. */
const GAP_MS = 1200;
const MAX_ATTEMPTS = 6;

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const requested = args.filter((arg) => !arg.startsWith('--'));
const slugs = requested.length > 0 ? requested : lessonSlugs();

const env = sampleEnv();
const apiKey = env.FISH_API_KEY || env.TTS_FISH_API_KEY;
if (!apiKey && !dryRun) {
  console.error('[synthesize] no FISH_API_KEY / TTS_FISH_API_KEY in the environment or .env files');
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Refused extends Error {}

async function synthesize(text, voice) {
  const body = { text, format: 'mp3', mp3_bitrate: 64 };
  // `default` is the service's default voice: no reference_id.
  if (voice && voice !== 'default') body.reference_id = voice;
  for (let attempt = 1; ; attempt += 1) {
    let response;
    try {
      response = await fetch(`${BASE_URL}/tts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          model: MODEL,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(120_000),
      });
    } catch (error) {
      if (attempt >= MAX_ATTEMPTS) throw error;
      await sleep(2000 * attempt);
      continue;
    }
    if (response.ok) {
      const bytes = Buffer.from(await response.arrayBuffer());
      const type = response.headers.get('content-type') ?? '';
      if (bytes.length === 0 || /json|html|text/.test(type)) {
        throw new Error(`Fish answered ${bytes.length} bytes of ${type || 'unknown type'}`);
      }
      return bytes;
    }
    const detail = (await response.text().catch(() => '')).slice(0, 300);
    if ((response.status === 429 || response.status >= 500) && attempt < MAX_ATTEMPTS) {
      const retryAfter = Number(response.headers.get('retry-after'));
      const wait =
        Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : 3000 * 2 ** (attempt - 1);
      console.warn(`[synthesize]   ${response.status}, retrying in ${Math.round(wait / 1000)} s`);
      await sleep(wait);
      continue;
    }
    // 401/402/403 and other 4xx: the key, the free model or the quota is
    // refused. Stop rather than try anything that could cost money.
    throw new Refused(`Fish Audio refused the request (${response.status}): ${detail}`);
  }
}

let made = 0;
let bytesTotal = 0;
try {
  for (const slug of slugs) {
    const { lines } = await buildLesson(slug);
    // One file per distinct (voice, text): a line spoken twice is synthesized once.
    const missing = [
      ...new Map(missingAudio(slug, lines).map((line) => [line.file, line])).values(),
    ];
    console.log(
      `[synthesize] ${slug}: ${lines.length} spoken lines, ${missing.length} to synthesize`,
    );
    if (dryRun || missing.length === 0) continue;
    const dir = join(PUBLIC, slug, 'audio');
    mkdirSync(dir, { recursive: true });
    for (const [index, line] of missing.entries()) {
      const bytes = await synthesize(line.text, line.voice);
      const path = join(dir, line.file);
      const partial = `${path}.part`;
      writeFileSync(partial, bytes);
      renameSync(partial, path);
      made += 1;
      bytesTotal += bytes.length;
      console.log(
        `[synthesize]   ${index + 1}/${missing.length} ${line.file} (${(bytes.length / 1024).toFixed(0)} KiB)`,
      );
      if (index < missing.length - 1) await sleep(GAP_MS);
    }
  }
} catch (error) {
  console.error(`[synthesize] stopped: ${error instanceof Error ? error.message : String(error)}`);
  console.error(`[synthesize] ${made} files written before the stop; rerun to continue.`);
  process.exit(error instanceof Refused ? 2 : 1);
}
console.log(`[synthesize] done: ${made} new files, ${(bytesTotal / 1024).toFixed(0)} KiB`);
