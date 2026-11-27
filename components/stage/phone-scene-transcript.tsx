'use client';

import { useEffect, useMemo, useRef } from 'react';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/hooks/use-i18n';
import { buildLectureNotes } from '@/lib/chat/lecture-notes';
import type { Scene } from '@/lib/types/stage';

interface PhoneSceneTranscriptProps {
  readonly scene: Scene;
  readonly sceneIndex: number;
  /** The playback engine's action index in this scene, or null before it has one. */
  readonly currentActionIndex?: number | null;
  /** False until playback has started, so nothing reads as "being spoken" yet. */
  readonly started: boolean;
  readonly canJumpToAction?: (sceneId: string, actionIndex: number) => boolean;
  readonly onJumpToAction?: (sceneId: string, actionIndex: number) => void;
}

/**
 * The phone player's reading pane: the scene's title and the teacher's
 * narration for the current scene, under the slide. A slide is a fixed 16:9
 * canvas, so on a portrait phone its text is small; this is the same text the
 * desktop notes panel lists (`buildLectureNotes`), at a readable size, with
 * the line being spoken highlighted and kept in view.
 */
export function PhoneSceneTranscript({
  scene,
  sceneIndex,
  currentActionIndex,
  started,
  canJumpToAction,
  onJumpToAction,
}: PhoneSceneTranscriptProps) {
  const { t } = useI18n();
  const scrollRef = useRef<HTMLDivElement>(null);

  const lines = useMemo(
    () =>
      (buildLectureNotes([scene])[0]?.items ?? []).flatMap((item) =>
        item.kind === 'speech' && item.text.trim()
          ? [{ id: item.actionId, actionIndex: item.actionIndex, text: item.text }]
          : [],
      ),
    [scene],
  );

  // The spoken line is the last speech at or before the engine's position:
  // the engine also stops on spotlight / laser actions between two lines.
  const activeIndex = useMemo(() => {
    if (!started || currentActionIndex == null) return -1;
    let active = -1;
    for (const line of lines) {
      if (line.actionIndex <= currentActionIndex) active = line.actionIndex;
    }
    return active;
  }, [lines, started, currentActionIndex]);

  // Keep the spoken line in view. The pane scrolls itself: `scrollIntoView`
  // would also move the clipped stage around it.
  useEffect(() => {
    const pane = scrollRef.current;
    if (!pane) return;
    if (activeIndex < 0) {
      pane.scrollTop = 0;
      return;
    }
    const line = pane.querySelector<HTMLElement>('[data-active]');
    if (!line) return;
    const top = line.offsetTop - (pane.clientHeight - line.offsetHeight) / 2;
    pane.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }, [activeIndex, scene.id]);

  return (
    <section
      data-testid="phone-scene-transcript"
      aria-label={t('chat.tabs.lecture')}
      className="aurora-phone-transcript flex min-h-0 w-full flex-1 flex-col overflow-hidden"
    >
      <header className="shrink-0 px-4 pt-3 pb-2">
        <p className="aurora-phone-transcript-kicker text-[12px] font-semibold leading-none">
          {t('chat.lectureNotes.pageLabel', { n: sceneIndex + 1 })}
        </p>
        <h2
          dir="auto"
          className="aurora-phone-transcript-title mt-1.5 text-start text-[17px] font-bold leading-snug"
        >
          {scene.title}
        </h2>
      </header>
      {lines.length > 0 && (
        <div
          ref={scrollRef}
          className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3"
        >
          {lines.map((line) => {
            const active = line.actionIndex === activeIndex;
            const canJump =
              !!onJumpToAction && (canJumpToAction?.(scene.id, line.actionIndex) ?? false);
            return (
              <button
                key={line.id}
                type="button"
                dir="auto"
                data-active={active || undefined}
                aria-current={active || undefined}
                disabled={!canJump}
                title={canJump ? t('chat.lectureNotes.jumpToLine') : undefined}
                onClick={() => onJumpToAction?.(scene.id, line.actionIndex)}
                className={cn(
                  'aurora-phone-transcript-line block min-h-11 w-full rounded-xl px-2.5 py-2 text-start text-[15px] leading-[1.75] transition-colors',
                  canJump ? 'cursor-pointer' : 'cursor-default',
                )}
              >
                {line.text}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
