#!/usr/bin/env node
// Post-deploy verification sweep for the curriculum KB (corpus6 refresh).
// Checks healthz, coverage, catalog sanity, and optionally sweeps every unit
// through /v1/unit-context asserting content serves with no garbage text.
// Usage:
//   node scripts/post-deploy-sweep.mjs --base https://kwdb.zobeidi.com \
//     --token <KB_API_TOKEN> [--old-token <stale-token>] [--max-chars 3000]
//     [--skip-sweep] [--out .tmp/sweep-report.json]
import { createHash } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const readArg = (name, fallback = undefined) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && index + 1 < args.length ? args[index + 1] : fallback;
};
const hasFlag = (name) => args.includes(`--${name}`);

const base = (readArg('base') ?? 'https://kwdb.zobeidi.com').replace(/\/+$/, '');
const token = readArg('token');
const oldToken = readArg('old-token');
const maxChars = Number(readArg('max-chars') ?? '3000');
const outPath = readArg('out') ?? '.tmp/sweep-report.json';
if (!token) {
  console.error('usage: post-deploy-sweep.mjs --base <url> --token <t> [--old-token <old>] [--skip-sweep]');
  process.exit(2);
}

const VALID_TRACKS = new Set(['general', 'scientific', 'literary']);
const ARABIC_SLUG_RE = /[\u0600-\u06FF]/;
// Æ-run OCR garbage (D13/A15) and dot-leaders leaking into blocks.
const GARBAGE_RE = /(?:\u00C6{3,}|\.{6,})/;

const report = { base, startedAt: new Date().toISOString(), checks: [], sweep: null };
const fail = (name, detail) => { report.checks.push({ name, ok: false, detail }); console.log(`FAIL ${name}: ${detail}`); };
const pass = (name, detail = '') => { report.checks.push({ name, ok: true, detail }); console.log(`ok   ${name}${detail ? `: ${detail}` : ''}`); };

async function call(pathname, { method = 'GET', body, token: useToken = token } = {}) {
  const response = await fetch(`${base}${pathname}`, {
    method,
    headers: { authorization: `Bearer ${useToken}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(120_000),
  });
  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-JSON error body */ }
  return { status: response.status, json, text };
}

// 1. healthz
{
  const { status, json } = await call('/healthz');
  if (status === 200 && json?.status === 'ok') pass('healthz', JSON.stringify(json));
  else fail('healthz', `HTTP ${status} ${json ? JSON.stringify(json) : ''}`);
}

// 2. stale-token must no longer authenticate after the rotation redeploy (D12)
if (oldToken) {
  const { status } = await call('/v1/coverage', { token: oldToken });
  if (status === 401) pass('stale-token-rejected', 'old token returns 401 (D12 verified)');
  else fail('stale-token-rejected', `old token got HTTP ${status} — rotation not active yet`);
}

// 3. coverage
let coverage = null;
{
  const { status, json } = await call('/v1/coverage');
  coverage = json;
  if (status === 200 && json) {
    pass('coverage', `courses=${json.courses} units=${json.units} lessons=${json.lessons} blocks=${json.contentBlocks} assets=${json.assets} versions=${json.activeVersions}`);
    report.coverage = json;
  } else fail('coverage', `HTTP ${status}`);
}

// 4. catalog sanity
let courses = [];
{
  let offset = 0;
  for (;;) {
    const { status, json } = await call(`/v1/catalog?offset=${offset}&limit=100`);
    if (status !== 200 || !json?.items) { fail('catalog', `HTTP ${status} at offset ${offset}`); break; }
    courses = courses.concat(json.items);
    offset += json.items.length;
    if (offset >= (json.total ?? 0) || !json.items.length) break;
  }
  if (courses.length) {
    pass('catalog-count', `${courses.length} courses`);
    const keys = new Map();
    const dupes = [];
    const badSubjects = [];
    const badTracks = [];
    let unitCount = 0;
    let lessonCount = 0;
    for (const course of courses) {
      unitCount += course.units?.length ?? 0;
      for (const unit of course.units ?? []) lessonCount += unit.lessons?.length ?? 0;
      const key = `${course.grade}|T${course.semester}|${course.subject}|${course.track}`;
      if (keys.has(key)) dupes.push(key);
      keys.set(key, course.courseId);
      if (ARABIC_SLUG_RE.test(course.subject) || !/^[a-z0-9-]+$/.test(course.subject)) badSubjects.push(`${key} (${course.courseId})`);
      if (!VALID_TRACKS.has(course.track)) badTracks.push(`${key}`);
    }
    report.catalog = { courses: courses.length, units: unitCount, lessons: lessonCount };
    if (dupes.length) fail('catalog-dupes', dupes.join(', ')); else pass('catalog-dupes', '0 duplicate (grade,term,subject,track)');
    if (badSubjects.length) fail('catalog-subject-slugs', badSubjects.join(', ')); else pass('catalog-subject-slugs', 'all English slugs');
    if (badTracks.length) fail('catalog-tracks', badTracks.join(', ')); else pass('catalog-tracks', 'all in {general,scientific,literary}');
  }
}

// 5. per-unit sweep
if (!hasFlag('skip-sweep') && courses.length) {
  const failures = [];
  const garbage = [];
  let swept = 0;
  let serving = 0;
  const queue = [];
  for (const course of courses) {
    for (const unit of course.units ?? []) {
      queue.push({ course, unit });
    }
  }
  const workers = Array.from({ length: 5 }, async () => {
    for (;;) {
      const item = queue.shift();
      if (!item) return;
      const { course, unit } = item;
      let result;
      try {
        result = await call('/v1/unit-context', {
          method: 'POST',
          body: { courseId: course.courseId, unitId: unit.id, maxChars, allowUnverified: true },
        });
      } catch (error) {
        failures.push(`${course.grade}/T${course.semester}/${course.subject} ${unit.id}: request error ${error.message}`);
        continue;
      }
      swept += 1;
      const context = result.json;
      if (result.status !== 200 || !context) {
        failures.push(`${course.grade}/T${course.semester}/${course.subject} ${unit.id}: HTTP ${result.status}`);
        continue;
      }
      const blocks = [...(context.primaryContent ?? []), ...(context.supportingMaterial ?? [])];
      const empty = context.status === 'not_available' || blocks.length === 0;
      if (empty) failures.push(`${course.grade}/T${course.semester}/${course.subject} ${unit.id}: status=${context.status} blocks=${blocks.length}`);
      else serving += 1;
      const mojibake = blocks.filter((block) => block.text?.includes('\uFFFD'));
      if (mojibake.length) failures.push(`${course.grade}/T${course.semester}/${course.subject} ${unit.id}: ${mojibake.length} mojibake blocks`);
      const junkBlocks = blocks.filter((block) => GARBAGE_RE.test(block.text ?? ''));
      if (junkBlocks.length >= 5) garbage.push(`${course.grade}/T${course.semester}/${course.subject} ${unit.id}: ${junkBlocks.length} garbage blocks`);
    }
  });
  await Promise.all(workers);
  report.sweep = { units: swept, serving, failures, garbage };
  console.log(`sweep: ${serving}/${swept} units serve content, ${failures.length} failures, ${garbage.length} garbage-heavy units`);
  for (const line of failures.slice(0, 30)) console.log(`  FAIL ${line}`);
  for (const line of garbage.slice(0, 10)) console.log(`  warn ${line}`);
  if (!failures.length && swept) pass('unit-sweep', `${serving}/${swept} units serve, 0 failures`);
  else if (failures.length) fail('unit-sweep', `${failures.length} unit failures (first in log)`);
}

// 6. spot checks (soft expectations; reported, never fatal)
if (courses.length) {
  const byKey = (grade, sem, subject) => courses.find((c) => c.grade === grade && c.semester === sem && c.subject === subject);
  const spots = [
    { name: 'D1 G12/T1 islamic-education rebuilt', course: byKey(12, 1, 'islamic-education'), expect: (c) => (c?.units ?? []).some((u) => (u.lessons ?? []).some((l) => /القضاء والقدر/.test(l.title))) },
    { name: 'D2 G10/T1 arabic real TOC', course: byKey(10, 1, 'arabic'), expect: (c) => (c?.units ?? []).length >= 4 && !(c?.units ?? []).every((u) => u.title === 'وحدة') },
    { name: 'D3 G10/T1 kuwait-studies >=5 units', course: byKey(10, 1, 'kuwait-studies'), expect: (c) => (c?.units ?? []).length >= 5 },
    { name: 'D4 G11/T2 geology rebuilt', course: courses.find((c) => c.grade === 11 && c.semester === 2 && c.subject === 'geology'), expect: (c) => (c?.units ?? []).length >= 2 },
  ];
  for (const spot of spots) {
    if (!spot.course) { report.checks.push({ name: spot.name, ok: null, detail: 'course absent from catalog (missing-term subject)' }); console.log(`skip ${spot.name}: no live course`); continue; }
    const ok = spot.expect(spot.course);
    if (ok) pass(spot.name, `${spot.course.courseId} units=${spot.course.units?.length}`);
    else fail(spot.name, `${spot.course.courseId} unexpected structure`);
  }
}

const digest = createHash('sha256').update(JSON.stringify(report)).digest('hex').slice(0, 12);
mkdirSync(path.dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(report, null, 2));
const failed = report.checks.filter((c) => c.ok === false).length + (report.sweep?.failures.length ?? 0);
console.log(`\nreport written to ${outPath} (${digest}); ${failed} failing check(s)`);
process.exit(failed ? 1 : 0);
