'use client';

/**
 * Alostad's slots in the workspace shell (see `lib/workbench/shell-extensions.tsx`).
 *
 * The shell is upstream's: the rail with search, My courses, the knowledge
 * base and the conversations. Its home surface is Alostad's own — the voxel
 * world with the lesson composer, the curriculum picker and the methods
 * library — so the product keeps one front door whichever way a visitor
 * arrives. The shell's conversation composer stays one step away ("New chat").
 */
import dynamic from 'next/dynamic';
import { useMemo, type ReactNode } from 'react';

import {
  WorkbenchShellExtensionsProvider,
  type WorkbenchShellExtensions,
} from '@/lib/workbench/shell-extensions';

// Loaded with the shell's home, not with every page under the root layout.
const ClassicHomePage = dynamic(() =>
  import('@/app/classic-home').then((module) => module.ClassicHomePage),
);

export function AlostadShellExtensions({ children }: { readonly children?: ReactNode }) {
  const value = useMemo<WorkbenchShellExtensions>(
    () => ({
      homeSurface: ({ onOpenChat }) => <ClassicHomePage embedded onOpenChat={onOpenChat} />,
      // The lesson every new library starts with: Alostad's own Arabic sample
      // (Ohm's law, one scene per lesson method) instead of upstream's
      // English guide, then the other sample lessons of the manifest. Built by
      // `scripts/build-sample-lesson.mjs` (see `content/sample-lessons/`).
      guideCourse: {
        src: '/sample-lessons/ohm-law/ar.json',
        samples: '/sample-lessons/index.json',
      },
    }),
    [],
  );
  return (
    <WorkbenchShellExtensionsProvider value={value}>{children}</WorkbenchShellExtensionsProvider>
  );
}
