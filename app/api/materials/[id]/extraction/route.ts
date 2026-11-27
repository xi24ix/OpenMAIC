/**
 * POST /api/materials/[id]/extraction — start one owner's source extraction;
 * the existing worker scanner claims it. For a classic upload this extracts it
 * again after its extraction failed (the composer's Retry), or starts one that
 * never started (`idle`), and answers the material as `GET /api/materials/[id]`
 * does, now `extracting`. An extraction that is running or ready is left as it
 * is (`409`); an id the owner does not have answers a plain 404.
 *
 * A PDF body may name the pages to process: `{ "pages": [1, 3, 8] }` or
 * `{ "pages": "all" }`. The selection is validated against the document,
 * stored on the material, and the PDF is sliced to it before the extractor
 * runs, so every extractor only sees the chosen pages. Page selection applies
 * to classic extraction only.
 */
import { usesClassicExtraction } from '@/lib/persistence/material-extraction-format';
import { fenceOwnerWrite } from '@/lib/persistence/owner-merges';
import {
  getOwnerMaterial,
  publicMaterial,
  startOwnerMaterialExtractions,
} from '@/lib/persistence/owner-materials';
import { wakeOwnerMaterialExtractor } from '@/lib/server/materials/extractor-wake';
import type { NextRequest } from 'next/server';
import {
  isServerPersistenceConfigured,
  isAgentRuntimeConfigured,
} from '@/lib/config/feature-flags';
import { ensureOwnerMaterialExtraction } from '@/lib/persistence/owner-material-extraction';
import { ownerJson, ownerApiError } from '@/lib/server/agent-runtime/route-response';
import { withRequestOwner } from '@/lib/server/identity/with-owner';
import { getMaterialByteStore } from '@/lib/server/materials/bytes';
import {
  libraryNotFound,
  libraryPersistence,
  libraryWriteError,
} from '@/lib/server/materials/library-routes';
import {
  InvalidPdfPageSelectionError,
  normalizePdfPages,
  readPdfPageCount,
} from '@/lib/server/materials/pdf-pages';

export const runtime = 'nodejs';

async function requestedPages(req: NextRequest): Promise<unknown> {
  if (!req.body) return undefined;
  const body = (await req.json().catch(() => null)) as { pages?: unknown } | null;
  return body && typeof body === 'object' ? body.pages : undefined;
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isServerPersistenceConfigured()) return new Response('Not found', { status: 404 });
  const { id } = await params;
  return withRequestOwner(req, async ({ ownerId }, headers) => {
    try {
      const pages = await requestedPages(req);
      const persistence = await libraryPersistence();
      const record = await persistence.withTransaction(async (tx) => {
        await fenceOwnerWrite(tx, ownerId);
        return getOwnerMaterial(tx, ownerId, id);
      });
      if (!record || record.kind !== 'source' || record.derivedFrom)
        return libraryNotFound(headers);
      if (usesClassicExtraction(record)) {
        let selection: { pages: number[]; sourcePageCount: number } | undefined;
        if (pages !== undefined) {
          if (record.mime !== 'application/pdf') {
            return ownerApiError(
              'INVALID_REQUEST',
              400,
              'Only PDF materials accept a page selection',
              headers,
            );
          }
          try {
            const bytes = await getMaterialByteStore().get(record.ossKey);
            const pageCount = await readPdfPageCount(bytes);
            selection = {
              pages:
                pages === 'all'
                  ? Array.from({ length: pageCount }, (_, index) => index + 1)
                  : normalizePdfPages(pages, pageCount),
              sourcePageCount: pageCount,
            };
          } catch (error) {
            if (error instanceof InvalidPdfPageSelectionError) {
              return ownerApiError('INVALID_REQUEST', 400, error.message, headers);
            }
            throw error;
          }
        }
        const started = selection
          ? await startOwnerMaterialExtractions(
              persistence.pool,
              ownerId,
              [id],
              ['idle', 'failed'],
              selection,
            )
          : await startOwnerMaterialExtractions(
              persistence.pool,
              ownerId,
              [id],
              ['idle', 'failed'],
            );
        if (!started.length)
          return ownerApiError(
            'INVALID_REQUEST',
            409,
            `The material's extraction is ${record.extraction?.status ?? 'idle'}`,
            headers,
          );
        wakeOwnerMaterialExtractor();
        const current = await getOwnerMaterial(persistence.pool, ownerId, id);
        return current
          ? ownerJson({ material: publicMaterial(current) }, 200, headers)
          : libraryNotFound(headers);
      }
      if (pages !== undefined) {
        // Library (asset-pool) materials are extracted whole by the agent runtime.
        return ownerApiError(
          'INVALID_REQUEST',
          400,
          'This material does not accept a page selection',
          headers,
        );
      }
      if (!isAgentRuntimeConfigured()) return new Response('Not found', { status: 404, headers });
      const outcome = await ensureOwnerMaterialExtraction(
        persistence.withTransaction,
        ownerId,
        id,
        { fence: 'request' },
      );
      // As with extract_material, queueing is enough: instrumentation starts the scanner.
      if (!outcome) return libraryNotFound(headers);
      return ownerJson(outcome, 200, headers);
    } catch (error) {
      return libraryWriteError(error, headers);
    }
  });
}
