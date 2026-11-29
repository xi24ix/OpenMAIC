#!/usr/bin/env node
/**
 * Rebuild a staging book's manifest.json/extraction.json units+lessons from a
 * visually-verified TOC spec (staging/toc-fixes/<book>.json), without re-running
 * OCR. Content blocks are re-assigned to lessons by page: segments pooled from
 * the existing extraction stay block-level; pages the old mapping never covered
 * fall back to one synthesized page-level segment built from the page text.
 *
 * Usage: node scripts/rebuild-toc.mjs <stagingBookDir> <tocSpec.json>
 *
 * Spec fields:
 *   printedOffset  PDF page = printed page + offset (default 0)
 *   units[]        { title, openerPage? (printed), pdfOpenerPage?, lessons[] }
 *   lessons[]      { title, printedPage?, pdfPage? } — the first lesson of a
 *                  unit starts at the unit opener page when one is declared.
 *
 * The originals are kept as manifest.orig.json / extraction.orig.json on first run.
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [bookDir, specPath] = process.argv.slice(2);
if (!bookDir || !specPath) {
  console.error('usage: node scripts/rebuild-toc.mjs <stagingBookDir> <tocSpec.json>');
  process.exit(1);
}
const manifestPath = path.join(bookDir, 'manifest.json');
const extractionPath = path.join(bookDir, 'extraction.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const extraction = JSON.parse(readFileSync(extractionPath, 'utf8'));
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
const pageCount = extraction.pageCount;
const offset = spec.printedOffset ?? 0;

// ---- build the ordered lesson page ranges ------------------------------------
const plans = [];
spec.units.forEach((unit, unitIndex) => {
  if (!unit.lessons?.length) throw new Error(`unit ${unitIndex + 1} (${unit.title}) has no lessons`);
  const unitPdfOpener = unit.pdfOpenerPage ?? (unit.openerPage ? unit.openerPage + offset : null);
  unit.lessons.forEach((lesson, lessonIndex) => {
    const own = lesson.pdfPage ?? (lesson.printedPage != null ? lesson.printedPage + offset : null);
    const start = lessonIndex === 0 && unitPdfOpener != null ? unitPdfOpener : own;
    if (start == null) throw new Error(`lesson "${lesson.title}" has no printedPage/pdfPage`);
    if (!Number.isInteger(start) || start < 1 || start > pageCount) {
      throw new Error(`lesson "${lesson.title}" start ${start} outside 1..${pageCount}`);
    }
    plans.push({ unitIndex, lessonIndex, title: lesson.title, start, end: null });
  });
});
for (let i = 1; i < plans.length; i++) {
  if (plans[i].start <= plans[i - 1].start) {
    throw new Error(`non-increasing lesson starts: "${plans[i - 1].title}"@${plans[i - 1].start} then "${plans[i].title}"@${plans[i].start}`);
  }
}
plans.forEach((plan, i) => {
  plan.end = i + 1 < plans.length ? plans[i + 1].start - 1 : pageCount;
});

// ---- pool existing per-page segments ------------------------------------------
const segmentsByPage = new Map();
for (const lesson of extraction.lessons ?? []) {
  for (const segment of lesson.segments ?? []) {
    const list = segmentsByPage.get(segment.page) ?? [];
    list.push({ bbox: segment.bbox, text: segment.text, textStatus: segment.textStatus });
    segmentsByPage.set(segment.page, list);
  }
}
const pageText = new Map();
for (const page of extraction.pages ?? []) pageText.set(page.page, { text: page.text ?? '', textStatus: page.textStatus });

// figures = every asset that is not a rendered page preview
const figures = (extraction.assets ?? []).filter((asset) => asset.kind !== 'page');
const pagePreviews = (extraction.assets ?? []).filter((asset) => asset.kind === 'page');
const figureByPage = new Map();
for (const figure of figures) {
  const list = figureByPage.get(figure.page) ?? [];
  list.push(figure);
  figureByPage.set(figure.page, list);
}

// ---- rebuild manifest + extraction lessons ------------------------------------
const newWarnings = [];
const warnings = (extraction.warnings ?? []).filter(
  (warning) => !/lesson \S+ has no extracted segments/.test(warning) && !/^dropped \d+ unit/.test(warning),
);
const lessonsByPage = new Map();
const manifestUnits = [];
const extractionLessons = [];

spec.units.forEach((unit, unitIndex) => {
  const unitId = `u${unitIndex + 1}`;
  const unitPlans = plans.filter((plan) => plan.unitIndex === unitIndex);
  const manifestLessons = [];
  for (const plan of unitPlans) {
    const lessonId = `${unitId}-l${plan.lessonIndex + 1}`;
    const pages = [];
    for (let page = plan.start; page <= plan.end; page++) pages.push(page);
    for (const page of pages) lessonsByPage.set(page, { unitId, lessonId });

    const visuals = [];
    const visualIds = [];
    for (const page of pages) {
      for (const figure of figureByPage.get(page) ?? []) {
        if (visualIds.includes(figure.id)) continue;
        visualIds.push(figure.id);
        visuals.push({ id: figure.id, page: figure.page, bbox: figure.bbox, kind: figure.kind, caption: figure.caption, purpose: figure.purpose });
      }
    }
    if (visuals.length > 200) {
      newWarnings.push(`lesson ${lessonId} truncated from ${visuals.length} visuals to 200`);
      visuals.length = 200;
    }

    const segments = [];
    let blockSegments = 0;
    for (const page of pages) {
      const pooled = segmentsByPage.get(page) ?? [];
      if (pooled.length > 0) {
        for (const segment of pooled) {
          segments.push({ page, bbox: segment.bbox, text: segment.text, textStatus: segment.textStatus });
          blockSegments++;
        }
      } else {
        const pageData = pageText.get(page);
        if (pageData && pageData.text.trim().length > 0) {
          segments.push({ page, text: pageData.text, textStatus: pageData.textStatus });
        }
      }
    }
    if (blockSegments === 0) {
      newWarnings.push(`lesson ${lessonId} has no block-level segments; page text was synthesized for pages ${pages[0]}-${pages[pages.length - 1]}`);
    }

    manifestLessons.push({
      id: lessonId,
      title: plan.title,
      order: plan.lessonIndex,
      objectives: [],
      segments: pages.map((page) => ({ page })),
      visuals,
    });
    extractionLessons.push({ lessonId, segments, visualIds });
  }
  manifestUnits.push({ id: unitId, title: unit.title, order: unitIndex, lessons: manifestLessons });
});

for (const asset of [...figures, ...pagePreviews]) {
  const owner = lessonsByPage.get(asset.page);
  asset.lessonIds = owner ? [owner.lessonId] : [];
}

const newManifest = { ...manifest, units: manifestUnits };
const newExtraction = { ...extraction, lessons: extractionLessons, warnings: [...warnings, ...newWarnings].sort() };

if (!existsSync(path.join(bookDir, 'manifest.orig.json'))) {
  copyFileSync(manifestPath, path.join(bookDir, 'manifest.orig.json'));
  copyFileSync(extractionPath, path.join(bookDir, 'extraction.orig.json'));
}
writeFileSync(manifestPath, JSON.stringify(newManifest, null, 2), 'utf8');
writeFileSync(extractionPath, JSON.stringify(newExtraction, null, 2), 'utf8');

console.log(`rebuilt ${bookDir}:`);
console.log(`  units: ${spec.units.length}, lessons: ${plans.length}, pages ${lessonsByPage.size}/${pageCount} covered`);
for (const warning of newWarnings) console.log(`  warning: ${warning}`);
