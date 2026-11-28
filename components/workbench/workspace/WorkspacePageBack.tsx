'use client';

/**
 * A workspace page's way back on a phone — one row, the same on every page
 * (my lessons, the knowledge base): the panes the page covers come back as
 * they were. From `md` the rail is on screen and the row is not drawn.
 */

import { ArrowLeft } from 'lucide-react';
import { useI18n } from '@/lib/hooks/use-i18n';

export function WorkspacePageBack({
  testId,
  onLeave,
}: {
  readonly testId: string;
  readonly onLeave: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex h-11 shrink-0 items-center px-4 md:hidden">
      <button
        type="button"
        data-testid={testId}
        onClick={onLeave}
        className="ws-quiet -ms-1 inline-flex h-11 items-center gap-1.5 px-1 text-[13px]"
      >
        {/* "Back" points against the reading direction: right in Arabic. */}
        <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden="true" />
        {t('workspace.knowledgeBase.back')}
      </button>
    </div>
  );
}
