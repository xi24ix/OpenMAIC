'use client';

/**
 * The teacher's lesson-method picks on the composer: kept in the browser so a
 * returning teacher finds the methods they last used, and shared by every
 * surface that shows or edits them (the library dialog, the composer chips).
 */
import { useCallback, useEffect, useState } from 'react';

import {
  MAX_PICKED_LESSON_METHODS,
  normalizePickedLessonMethods,
  type LessonMethodId,
} from './catalog';

export const LESSON_METHODS_STORAGE_KEY = 'lessonMethods';

export function readLessonMethods(): LessonMethodId[] {
  try {
    const raw = localStorage.getItem(LESSON_METHODS_STORAGE_KEY);
    return raw ? normalizePickedLessonMethods(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function writeLessonMethods(methods: readonly LessonMethodId[]): void {
  try {
    localStorage.setItem(LESSON_METHODS_STORAGE_KEY, JSON.stringify(methods));
  } catch {
    /* storage unavailable: the picks live for this page only */
  }
}

export function useLessonMethods() {
  // Empty on the server and on the first client render (no hydration
  // mismatch); the stored picks arrive right after mount.
  const [methods, setMethodsState] = useState<LessonMethodId[]>([]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser storage after mount
    setMethodsState(readLessonMethods());
  }, []);

  const setMethods = useCallback((next: readonly LessonMethodId[]) => {
    const clean = normalizePickedLessonMethods(next);
    setMethodsState(clean);
    writeLessonMethods(clean);
  }, []);

  const toggle = useCallback((id: LessonMethodId) => {
    setMethodsState((current) => {
      // A pick past the library's limit is refused here too; the library
      // tells the teacher why (see `LessonMethodsButton`).
      if (!current.includes(id) && current.length >= MAX_PICKED_LESSON_METHODS) return current;
      const next = current.includes(id)
        ? current.filter((entry) => entry !== id)
        : normalizePickedLessonMethods([...current, id]);
      writeLessonMethods(next);
      return next;
    });
  }, []);

  return { methods, setMethods, toggle };
}
