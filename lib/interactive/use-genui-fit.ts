import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ClientBox } from '@/lib/edit/visible-client-rect';
import {
  INITIAL_GENUI_FIT_STATE,
  fitGenUiViewport,
  fitResponsiveGenUiViewport,
  parseGenUiContentReport,
  reduceGenUiFit,
  shouldShowGenUiMoreCue,
  type FittedGenUiViewport,
  type GenUiContentReport,
  type GenUiFitState,
} from './logical-viewport';

interface FitStore {
  readonly key: string;
  readonly fit: GenUiFitState;
  readonly report: GenUiContentReport | null;
}

/**
 * State is keyed by the document and the slot's plain logical viewport, not
 * its pixel size: slots of the same aspect (a pane animating to full screen)
 * give the page the same viewport, so the page has nothing new to report and
 * its fit must carry over.
 */
function fitKey(slot: ClientBox | null, documentKey: string, responsive: boolean): string {
  const base = slot ? fitSlot(slot, null, responsive) : null;
  const size = base && base.scale > 0 ? `${Math.round(base.width)}x${Math.round(base.height)}` : '';
  return `${responsive ? 'r' : ''}${size}\n${documentKey}`;
}

/** The fit of one slot: a responsive page takes the slot's own pixels. */
function fitSlot(
  slot: ClientBox,
  content: GenUiFitState['content'],
  responsive: boolean,
): FittedGenUiViewport {
  return responsive ? fitResponsiveGenUiViewport(slot) : fitGenUiViewport(slot, content);
}

/** Message the host sends once it listens, so the page re-posts its extent. */
export const GENUI_FIT_REPORT_REQUEST = { __maicFitReportRequest: true } as const;
/** Message the "more below" cue sends to scroll the page by most of a screen. */
export const GENUI_FIT_SCROLL_REQUEST = { __maicFitScrollBy: true } as const;

/**
 * Fit a GenUI frame to its slot and to the content its page reports.
 *
 * State belongs to one document at one slot size: a new document, or a slot of
 * a different size, starts again from the plain slot fit, so the refit budget
 * is per load and per layout. `handleMessage` consumes the page's
 * `content-extent` reports (returning `true` when it did) and the caller routes
 * every message from its own frame through it.
 */
export function useGenUiFit(
  slot: ClientBox | null,
  documentKey: string,
  /** The page declared itself responsive (`isResponsiveGenUiPage`). */
  responsive = false,
): {
  readonly viewport: FittedGenUiViewport | null;
  readonly showMoreCue: boolean;
  readonly handleMessage: (data: unknown) => boolean;
  /** Changes whenever the fit starts over; ask the page for a fresh report then. */
  readonly fitKey: string;
} {
  const key = fitKey(slot, documentKey, responsive);
  const [store, setStore] = useState<FitStore>(() => ({
    key,
    fit: INITIAL_GENUI_FIT_STATE,
    report: null,
  }));
  const current: FitStore =
    store.key === key ? store : { key, fit: INITIAL_GENUI_FIT_STATE, report: null };
  const viewport = slot ? fitSlot(slot, current.fit.content, responsive) : null;

  const latest = useRef<{ key: string; slot: ClientBox | null; responsive: boolean }>({
    key,
    slot,
    responsive,
  });
  useLayoutEffect(() => {
    latest.current = { key, slot, responsive };
  }, [key, slot, responsive]);

  const handleMessage = useCallback((data: unknown): boolean => {
    const report = parseGenUiContentReport(data);
    if (!report) return false;
    const { key: liveKey, slot: liveSlot, responsive: liveResponsive } = latest.current;
    // A responsive page scrolls its own overflow: its reports never refit it.
    if (!liveSlot || liveResponsive) return true;
    setStore((prev) => {
      const base: FitStore =
        prev.key === liveKey ? prev : { key: liveKey, fit: INITIAL_GENUI_FIT_STATE, report: null };
      const applied = fitGenUiViewport(liveSlot, base.fit.content);
      return { key: liveKey, fit: reduceGenUiFit(base.fit, report, applied), report };
    });
    return true;
  }, []);

  return {
    viewport,
    showMoreCue:
      viewport && !responsive
        ? shouldShowGenUiMoreCue(current.report, viewport, current.fit)
        : false,
    handleMessage,
    fitKey: key,
  };
}
