'use client';

import { useState, useEffect, useMemo, useRef, useDeferredValue, useCallback } from 'react';
import type { ComponentProps } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Folder,
  FolderPlus,
  Pencil,
  Trash2,
  Search,
  Settings,
  Sun,
  Moon,
  Monitor,
  Upload,
  Sparkles,
  Atom,
  X,
  Presentation,
  Loader2,
  Pickaxe,
} from 'lucide-react';
import { useI18n } from '@/lib/hooks/use-i18n';
import { useAccessCodeGateOpen } from '@/components/access-code-guard';
import { LanguageSwitcher } from '@/components/language-switcher';
import { AlostadLogo } from '@/components/brand/alostad-logo';
import { AccountMenu } from '@/components/auth/account-menu';
import { useStyleTheme } from '@/lib/hooks/use-style-theme';
import { VoxelHero } from '@/components/home/voxel-hero';
import { WhatsAppIcon } from '@/components/icons/whatsapp-icon';
import {
  ALOSTAD_DEVELOPER_NAME,
  ALOSTAD_DEVELOPER_URL,
  ALOSTAD_WHATSAPP_URL,
} from '@/lib/workbench/shell-links';
import dynamic from 'next/dynamic';

/** The voxel world background — the lightweight living-world scene (client-only). */
const WorldScene = dynamic(
  () => import('@/components/voxel/world-scene').then((m) => m.WorldScene),
  { ssr: false },
);
// The voxel hero itself is a plain client component: it has no window access
// outside effects, so it server-renders (no empty first viewport) and the
// design-pixel fit() runs on hydration.
import { createLogger } from '@/lib/logger';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupInput, InputGroupButton } from '@/components/ui/input-group';
import { cn } from '@/lib/utils';
import { SettingsDialog } from '@/components/settings';
import { GenerationToolbar } from '@/components/generation/generation-toolbar';
import { SkillPicker, type GenerationSkill } from '@/components/generation/skill-picker';
import {
  LessonMethodChips,
  LessonMethodsButton,
} from '@/components/generation/lesson-methods-library';
import { useLessonMethods } from '@/lib/lesson-methods/use-lesson-methods';
import { CurriculumLessonPicker } from '@/components/curriculum/curriculum-lesson-picker';
import {
  LearnerOptionsButton,
  learnerOptionsSummary,
  readLearnerOptions,
  writeLearnerOptions,
  type LearnerOptions,
} from '@/components/generation/learner-options-button';
import { useTheme } from '@/lib/hooks/use-theme';
import { useRestorePresetAgentChoice } from '@/lib/hooks/use-restore-preset-agent-choice';
import {
  courseGenerationUsable,
  requireModelCapabilities,
} from '@/lib/model-settings/capabilities';
import {
  RunApiError,
  discardGenerationRun,
  runApiErrorText,
} from '@/lib/generation-run-client/api';
import {
  RunStartRefusedError,
  startClassicRun,
  startDefinitelyRefused,
} from '@/lib/generation-run-client/start';
import {
  useCourseMaterials,
  type CourseMaterialMessage,
} from '@/lib/generation-run-client/use-course-materials';
import { useCourseMaterialCapabilities } from '@/lib/generation-run-client/use-course-material-capabilities';
import { useOwnerRuns } from '@/lib/generation-run-client/use-owner-runs';
import {
  courseRunHref,
  courseRunStatus,
  pendingCourseName,
  pendingCourseRuns,
  runsByCourse,
  type CourseRunStatus,
} from '@/lib/generation-run-client/course-card';
import type { RunSnapshot } from '@/lib/generation-run-client/types';
import type { GenerationSourceVisual } from '@/lib/server/generation/run/types';
import { CourseRunStatusLabel } from '@/components/generation/course-run-status-label';
import { useModelCapabilities } from '@/lib/model-settings/use-model-settings';
import {
  StageListItem,
  listStages,
  deleteStageData,
  renameStage,
  listFolders,
  createFolder,
  renameFolder,
  deleteFolder,
  setStageFolder,
  FolderNameError,
  LIBRARY_CHANGED_EVENT,
  type DeleteFolderMode,
} from '@/lib/utils/stage-storage';
import type { FolderRecord } from '@/lib/types/folder';
import { displayNameWidth, FOLDER_NAME_MAX_WIDTH } from '@/lib/utils/folder-name-validation';
import { FolderCard } from '@/components/discovery/folder-card';
import { NewFolderDialog } from '@/components/discovery/folder-dialogs';
import { MoveToFolderMenu } from '@/components/discovery/move-to-folder-menu';
import { LibrarySkeleton } from '@/components/discovery/library-skeleton';
import { LiveInteractiveCover } from '@/components/discovery/live-interactive-cover';
import { SlideThumbnail } from '@/components/slide-renderer/SlideThumbnail';
import type { CourseThumbnail } from '@/lib/utils/course-cover';
import { useMediaGenerationStore } from '@/lib/store/media-generation';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useCourseThumbnails } from '@/lib/hooks/use-course-thumbnails';
import { ThumbnailSkeleton } from '@/components/discovery/thumbnail-skeleton';
import { useNearViewport } from '@/lib/hooks/use-near-viewport';
import { SpeechButton } from '@/components/audio/speech-button';
import { useImportClassroom } from '@/lib/import/use-import-classroom';
import { isPptxImportEnabled, shouldShowVocationalTestUi } from '@/lib/config/feature-flags';
import { useImportPptx } from '@/lib/import/use-import-pptx';

const log = createLogger('Home');

const RECENT_OPEN_STORAGE_KEY = 'recentClassroomsOpen';
/** The old interactive toggle's key, migrated into the learner popover once. */
const INTERACTIVE_MODE_STORAGE_KEY = 'interactiveModeEnabled';

// PPTX import is still scaffolding: `useImportPptx` has no `onImported` consumer
// yet, so the flow only logs the parsed slides. Hide the entry point behind a
// flag until it's wired end-to-end, so the UI doesn't expose a no-op button.
const PPTX_IMPORT_ENABLED = isPptxImportEnabled();

interface FormState {
  requirement: string;
  vocationalTestMode: boolean;
}

const initialFormState: FormState = {
  requirement: '',
  vocationalTestMode: false,
};

interface HomePageProps {
  /**
   * Rendered as the workspace shell's home surface: the shell owns the page
   * chrome (its rail and account menu replace this page's own top bar) and
   * the pane's height.
   */
  embedded?: boolean;
  /** Embedded only: bring up the shell's conversation composer. */
  onOpenChat?: () => void;
}

function HomePage({ embedded = false, onOpenChat }: HomePageProps) {
  const { t } = useI18n();
  const { theme, setTheme } = useTheme();
  const { styleTheme, setStyleTheme } = useStyleTheme();
  const router = useRouter();
  useRestorePresetAgentChoice();
  // What the material popover says about the attached set (a refused file, an
  // unsupported format); the version drops an answer the popover outlived.
  const [materialNotice, setMaterialNotice] = useState<string | null>(null);
  const materialNoticeVersion = useRef(0);
  const clearMaterialNotice = useCallback(() => {
    materialNoticeVersion.current += 1;
    setMaterialNotice(null);
  }, []);
  // The entrance is CSS, not a JS-driven animation, so the server-rendered
  // hero is painted (and fades in) before the page's scripts have loaded
  // instead of staying invisible.
  const heroEnter = (classes: string) =>
    `animate-in fill-mode-both ease-out motion-reduce:animate-none ${classes}`;
  const showVocationalTestUi = shouldShowVocationalTestUi();
  const [form, setForm] = useState<FormState>(initialFormState);
  const [selectedSkills, setSelectedSkills] = useState<GenerationSkill[]>([]);
  // The lesson methods picked from the methods library: each becomes one
  // scene of its own in the generated lesson.
  const lessonMethods = useLessonMethods();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<
    import('@/lib/types/settings').SettingsSection | undefined
  >(undefined);

  // Generation needs the course slots it resolves (outline, content, actions)
  // to name a model, whether or not the llm root does (the server's view;
  // while it cannot be read the server has the last word).
  const hasUsableProvider = courseGenerationUsable(useModelCapabilities());
  const [recentOpen, setRecentOpen] = useState(true);
  const persistRecentOpen = (next: boolean) => {
    setRecentOpen(next);
    try {
      localStorage.setItem(RECENT_OPEN_STORAGE_KEY, String(next));
    } catch {
      /* ignore */
    }
  };

  // The composer's learner options (who the lesson serves, support needs,
  // teaching style), persisted device-local like the rest of the composer
  // state. A browser that only ever used the old interactive toggle migrates
  // into the popover as the `interactive` style.
  const [learner, setLearner] = useState<LearnerOptions>(() => {
    try {
      return readLearnerOptions();
    } catch {
      return { audience: 'student', supportProfile: 'none', teachingStyle: 'classic' };
    }
  });
  const updateLearner = (next: LearnerOptions) => {
    setLearner(next);
    writeLearnerOptions(next);
  };

  // Hydrate client-only state after mount (avoids SSR mismatch)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(RECENT_OPEN_STORAGE_KEY);
      if (saved !== null) setRecentOpen(saved !== 'false');
    } catch {
      /* localStorage unavailable */
    }
    try {
      const savedInteractiveMode = localStorage.getItem(INTERACTIVE_MODE_STORAGE_KEY);
      if (savedInteractiveMode === 'true' && localStorage.getItem('learnerOptions') === null) {
        updateLearner({ ...learner, teachingStyle: 'interactive' });
      }
    } catch {
      /* localStorage unavailable */
    }
  }, []);

  const [themeOpen, setThemeOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);

  // Close the style dropdown when clicking outside (same pattern as theme).
  useEffect(() => {
    if (!styleOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setStyleOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [styleOpen]);
  const [error, setError] = useState<string | null>(null);
  // True while the Generate click starts the run. Doubles as the guard flag
  // that freezes the course material set for the duration of the start and as
  // the switch that disables the toolbar's add/remove/Retry affordances, so
  // the run is always started from a set that cannot change under it.
  const [preparingGenerate, setPreparingGenerate] = useState(false);
  const [classrooms, setClassrooms] = useState<StageListItem[]>([]);
  // First-slide thumbnails load lazily, per card near the viewport: the list
  // renders as soon as /api/stages answers, never behind every course's
  // document and media.
  const { thumbnails, requestThumbnail, retainThumbnails } = useCourseThumbnails();
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Course folders — device-local grouping. `currentFolderId === undefined`
  // is the root view (folders + unfiled courses); a folder id navigates into
  // that folder's course list. Searching flattens every course regardless of
  // folder and annotates each with its folder name.
  const [folders, setFolders] = useState<FolderRecord[]>([]);
  // True once the initial classroom + folder loads resolve. Guards layout
  // selection so the hero does not flip between full-screen and compact as the
  // two async reads land (avoids a visible layout shift on first paint).
  const [hydrated, setHydrated] = useState(false);
  const [currentFolderId, setCurrentFolderId] = useState<string | undefined>(undefined);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  // When set, the new-folder dialog is creating a folder AND moving this course
  // into it (entered via the move-menu's "new folder" entry).
  const [createAndMoveTarget, setCreateAndMoveTarget] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    if (!themeOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [themeOpen]);

  const loadClassrooms = async () => {
    try {
      const list = await listStages();
      setClassrooms(list);
      retainThumbnails(new Set(list.map((c) => c.id)));
    } catch (err) {
      log.error('Failed to load classrooms:', err);
      toast.error('Persistence is unavailable. Saved classrooms could not be loaded.');
    }
  };

  // Courses being generated on the server: a card from the moment the run
  // starts, live through the owner's run stream.
  const { runs, forget: forgetRun } = useOwnerRuns({
    onCourseChanged: () => void loadClassrooms(),
  });

  const loadFolders = async () => {
    try {
      setFolders(await listFolders());
    } catch (err) {
      log.error('Failed to load folders:', err);
    }
  };

  // Capture the active folder when an import starts so the imported course
  // lands in that folder, not whichever folder is active when the async import
  // resolves (the user may have navigated away in the meantime).
  const importFolderRef = useRef<string | undefined>(undefined);
  const handleImportSuccess = async (importedStageId: string) => {
    const folderId = importFolderRef.current;
    importFolderRef.current = undefined;
    // File the imported course into the folder that was active when the
    // import began, before refreshing the list so the card appears in place.
    if (folderId) {
      try {
        await setStageFolder(importedStageId, folderId);
      } catch (err) {
        log.error('Failed to assign imported course to folder:', err);
        toast.error(t('classroom.moveFailed'));
      }
    }
    await loadClassrooms();
  };
  const { importing, fileInputRef, triggerFileSelect, handleFileChange } =
    useImportClassroom(handleImportSuccess);
  const triggerImport = () => {
    importFolderRef.current = currentFolderId;
    triggerFileSelect();
  };

  const {
    importing: pptxImporting,
    fileInputRef: pptxFileInputRef,
    triggerFileSelect: triggerPptxFileSelect,
    handleFileChange: handlePptxFileChange,
  } = useImportPptx();

  // Behind an access-code gate these reads are refused (401) until the code
  // is accepted, and a refused load would surface as a persistence error.
  // Wait for the gate; the guard remounts this page once it opens.
  const gateOpen = useAccessCodeGateOpen();

  useEffect(() => {
    if (!gateOpen) return;
    // Clear stale media store to prevent cross-course thumbnail contamination.
    // The store may hold tasks from a previously visited classroom whose elementIds
    // (gen_img_1, etc.) collide with other courses' placeholders.
    useMediaGenerationStore.getState().revokeObjectUrls();
    useMediaGenerationStore.setState({ tasks: {} });

    // Read sessionStorage on the client only (avoids SSR hydration mismatch).
    // Both reads resolve before flipping `hydrated`, so the hero layout does
    // not thrash as each lands independently.
    void Promise.all([loadClassrooms(), loadFolders()]).finally(() => setHydrated(true));

    // Courses can arrive in the background (the one-way import of what this
    // browser stored before persistence moved to the server).
    const onLibraryChanged = () => {
      void Promise.all([loadClassrooms(), loadFolders()]);
    };
    window.addEventListener(LIBRARY_CHANGED_EVENT, onLibraryChanged);

    return () => {
      window.removeEventListener(LIBRARY_CHANGED_EVENT, onLibraryChanged);
    };
  }, [gateOpen]);

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPendingDeleteId(id);
  };

  const confirmDelete = async (id: string) => {
    setPendingDeleteId(null);
    try {
      // A card whose course does not exist yet is its run: discarding the run
      // deletes it. Deleting a course ends its run.
      const pendingRun = runs.find((run) => run.id === id);
      if (pendingRun) {
        await discardGenerationRun(id);
        forgetRun(id);
        return;
      }
      await deleteStageData(id);
      await loadClassrooms();
    } catch (err) {
      log.error('Failed to delete classroom:', err);
      toast.error('Failed to delete classroom');
    }
  };

  const handleRename = async (id: string, newName: string) => {
    try {
      await renameStage(id, newName);
      setClassrooms((prev) => prev.map((c) => (c.id === id ? { ...c, name: newName } : c)));
    } catch (err) {
      log.error('Failed to rename classroom:', err);
      toast.error(t('classroom.renameFailed'));
    }
  };

  // ─── Folder handlers ────────────────────────────────────────────────
  const handleCreateFolder = async (name: string) => {
    const folder = await createFolder(name);
    setFolders((prev) => [...prev, folder]);
    // If this create came from the move-menu's "new folder" entry, move the
    // requesting course into the freshly created folder.
    if (createAndMoveTarget) {
      await handleMoveCourse(createAndMoveTarget, folder.id);
      setCreateAndMoveTarget(null);
    }
  };

  const handleRenameFolder =
    (folder: FolderRecord) =>
    async (newName: string): Promise<string | null> => {
      // Empty or unchanged input just exits editing without an error.
      const trimmed = newName.trim();
      if (!trimmed || trimmed === folder.name) return null;
      try {
        await renameFolder(folder.id, newName);
        setFolders((prev) => prev.map((f) => (f.id === folder.id ? { ...f, name: trimmed } : f)));
        return null;
      } catch (err) {
        if (err instanceof FolderNameError) {
          if (err.kind === 'duplicate') return t('classroom.folderNameExists');
          if (err.kind === 'tooLong')
            return t('classroom.folderWidth', {
              width: displayNameWidth(trimmed),
              max: FOLDER_NAME_MAX_WIDTH,
            });
          return t('classroom.folderNameHint');
        }
        log.error('Failed to rename folder:', err);
        return t('classroom.folderRenameFailed');
      }
    };

  const confirmDeleteFolder = async (folder: FolderRecord, mode: DeleteFolderMode) => {
    try {
      await deleteFolder(folder.id, mode);
      if (currentFolderId === folder.id) setCurrentFolderId(undefined);
    } catch (err) {
      log.error('Failed to delete folder:', err);
      toast.error(t('classroom.folderDeleteFailed'));
    } finally {
      // Always refresh authoritative state: in 'remove' mode a partial failure
      // may have durably deleted some courses before throwing, and the UI must
      // reflect that rather than leaving stale cards/counts behind.
      await Promise.all([loadFolders(), loadClassrooms()]);
    }
  };

  const handleMoveCourse = async (stageId: string, folderId: string | undefined) => {
    // Optimistic update for snappy UI; the persistence call follows.
    setClassrooms((prev) => prev.map((c) => (c.id === stageId ? { ...c, folderId } : c)));
    try {
      await setStageFolder(stageId, folderId);
    } catch (err) {
      log.error('Failed to move course:', err);
      toast.error(t('classroom.moveFailed'));
      // Revert on failure.
      await loadClassrooms();
    }
  };

  // From the move-menu's "new folder" entry: remember the course, then open the
  // folder dialog. The actual create+move happens in handleCreateFolder once the
  // name is confirmed. (A Radix DropdownMenu is modal, so the name input cannot
  // live inside it; the dialog is the focus surface.)
  const handleCreateAndMove = (stageId: string) => () => {
    setCreateAndMoveTarget(stageId);
    setNewFolderOpen(true);
  };

  const deferredSearchQuery = useDeferredValue(searchQuery);
  const filteredClassrooms = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    if (!q) return classrooms;
    return classrooms.filter((c) => {
      const name = c.name?.toLowerCase() ?? '';
      const desc = c.description?.toLowerCase() ?? '';
      return name.includes(q) || desc.includes(q);
    });
  }, [classrooms, deferredSearchQuery]);

  // Folder-aware view model. Searching collapses the hierarchy: every matching
  // course is shown flat, annotated with its folder name. Otherwise the root
  // view shows folder tiles + unfiled courses, and a folder view shows only
  // that folder's members.
  const folderNameById = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);
  const isSearching = deferredSearchQuery.trim().length > 0;
  // The course tiles rendered in the active view: search flattens everything;
  // a folder shows only its members; the root shows unfiled courses (folder
  // tiles are rendered separately above them).
  const visibleClassrooms = useMemo(() => {
    if (isSearching) return filteredClassrooms;
    if (currentFolderId) return filteredClassrooms.filter((c) => c.folderId === currentFolderId);
    return filteredClassrooms.filter(
      (c) => c.folderId === undefined || !folderNameById.has(c.folderId),
    );
  }, [filteredClassrooms, isSearching, currentFolderId, folderNameById]);
  const currentFolderClassrooms = useMemo(
    () => (currentFolderId ? classrooms.filter((c) => c.folderId === currentFolderId) : []),
    [classrooms, currentFolderId],
  );
  const courseCountByFolder = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of classrooms) {
      if (c.folderId) counts.set(c.folderId, (counts.get(c.folderId) ?? 0) + 1);
    }
    return counts;
  }, [classrooms]);
  // Up to 3 member course covers per folder, for the folder tile's cover
  // stack. Members are ordered by updatedAt desc so the frontmost cover is
  // the most recently touched course. The members that fill (or, not loaded
  // yet, may fill) those 3 slots are the tile's cover candidates: it loads
  // their thumbnails while it is near the viewport, and a member without a
  // cover gives its slot to the next one.
  const folderCovers = useMemo(() => {
    const byFolder = new Map<string, { covers: CourseThumbnail[]; candidates: StageListItem[] }>();
    for (const c of [...classrooms].sort((a, b) => b.updatedAt - a.updatedAt)) {
      if (!c.folderId) continue;
      const entry = byFolder.get(c.folderId) ?? { covers: [], candidates: [] };
      byFolder.set(c.folderId, entry);
      if (entry.candidates.length >= 3) continue;
      const cover = thumbnails[c.id];
      if (cover === null) continue;
      entry.candidates.push(c);
      if (cover) entry.covers.push(cover);
    }
    return byFolder;
  }, [classrooms, thumbnails]);
  const currentFolder = folders.find((f) => f.id === currentFolderId);

  const listedStageIds = useMemo(() => new Set(classrooms.map((c) => c.id)), [classrooms]);
  const runByStageId = useMemo(() => runsByCourse(runs), [runs]);
  // Runs whose course is not in the library yet are cards of their own.
  const pendingRuns = useMemo(
    () => pendingCourseRuns(runs, listedStageIds),
    [runs, listedStageIds],
  );
  const showPendingRuns = !isSearching && currentFolderId === undefined;

  const updateForm = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  // Attached materials upload and extract at once; Generate waits for them.
  const courseMaterials = useCourseMaterials();
  const reportRemovedMaterials = useCallback((message: string) => {
    setMaterialNotice(message);
    // Settings can change the parser while the material popover is closed.
    toast.error(message);
  }, []);
  useCourseMaterialCapabilities(
    courseMaterials.materials,
    courseMaterials.remove,
    reportRemovedMaterials,
    preparingGenerate,
  );
  const materialMessage = (message: CourseMaterialMessage) =>
    message.text ?? (message.key ? t(message.key, message.values) : '');

  const addCourseMaterials = async (files: File[]) => {
    // The set is frozen while a run is being started.
    if (preparingGenerate) return;
    const version = materialNoticeVersion.current;
    const refusal = await courseMaterials.add(files);
    if (version === materialNoticeVersion.current) {
      setMaterialNotice(refusal ? materialMessage(refusal) : null);
    }
  };

  const removeCourseMaterial = (id: string) => {
    if (preparingGenerate) return;
    courseMaterials.remove(id);
  };

  const handleGenerate = async (overrides?: {
    requirement?: string;
    skillIds?: readonly string[];
    maxScenes?: number;
    sourceVisuals?: readonly GenerationSourceVisual[];
    interactive?: boolean;
    /** The requirement already is a structured brief (the curriculum picker). */
    requirementPrepared?: boolean;
  }): Promise<boolean> => {
    // No model/provider guard here: generation is gated by `canGenerate`
    // (requires a usable provider), and under the #580 invariant a usable
    // provider always has a concrete model. State A (no usable provider)
    // surfaces through the toolbar's single Configure-Provider affordance.
    if (preparingGenerate) return false;
    const requirement = overrides?.requirement ?? form.requirement;
    if (!requirement.trim()) {
      setError(t('upload.requirementRequired'));
      return false;
    }

    setError(null);

    // The set is frozen while the run starts (`preparingGenerate` makes add,
    // remove and Retry inert), from the ready materials in their order.
    setPreparingGenerate(true);
    // The run releases the materials it is started from once it is over.
    // Handed off before anything is awaited: a navigation in between must not
    // delete them under the run.
    const materialIds = courseMaterials.handOff();
    try {
      // Nothing is started from settings that could not be read.
      const capabilities = await requireModelCapabilities();
      if (!capabilities) throw new Error(t('generation.modelSettingsUnavailable'));
      // Nor from a material that went meanwhile: its chip shows it removed.
      if (materialIds.length > 0 && !(await courseMaterials.verify())) {
        throw new Error(t('toolbar.materialUnavailable'));
      }
      const run = await startClassicRun({
        requirement,
        materialIds,
        skillIds: [...(overrides?.skillIds ?? selectedSkills.map((skill) => skill.id))],
        maxScenes: overrides?.maxScenes,
        sourceVisuals: overrides?.sourceVisuals,
        // Interactive, game and animation styles all plan interactive scenes;
        // game and animation additionally bias WHICH widgets the outline plans.
        interactive:
          overrides?.interactive ??
          (form.vocationalTestMode ? true : learner.teachingStyle !== 'classic'),
        taskEngine: form.vocationalTestMode,
        ...(learner.audience !== 'student' ? { audience: learner.audience } : {}),
        ...(learner.supportProfile !== 'none' ? { supportProfile: learner.supportProfile } : {}),
        ...(learner.teachingStyle === 'game' || learner.teachingStyle === 'animation'
          ? { teachingStyle: learner.teachingStyle }
          : {}),
        // Free prompt and curriculum lesson alike: each picked method becomes
        // one scene of its own.
        methods: lessonMethods.methods,
        ...(overrides?.requirementPrepared ? { requirementPrepared: true } : {}),
        capabilities,
      });
      router.push(`/generation-preview?run=${encodeURIComponent(run.id)}`);
      return true;
    } catch (err) {
      log.error('Error starting generation:', err);
      // Only a definitive refusal says no run holds them: they stay attached.
      // A lost answer may hide a run that releases them when it is over.
      if (!(err instanceof RunApiError) || startDefinitelyRefused(err)) {
        courseMaterials.takeBack(materialIds);
      }
      if (err instanceof RunStartRefusedError) {
        setError(t(err.reason, err.values));
      } else if (err instanceof RunApiError) {
        setError(runApiErrorText(err, t));
      } else {
        setError(err instanceof Error ? err.message : t('upload.generateFailed'));
      }
      return false;
    } finally {
      // Unfreeze the set once prep settles (navigation unmounts this page, so
      // this is normally a no-op on the way out).
      setPreparingGenerate(false);
    }
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return t('classroom.today');
    if (diffDays === 1) return t('classroom.yesterday');
    if (diffDays < 7) return `${diffDays} ${t('classroom.daysAgo')}`;
    return date.toLocaleDateString();
  };

  // Generate waits for every attached material to be uploaded and extracted.
  const canGenerate = !!form.requirement.trim() && hasUsableProvider && courseMaterials.allReady;

  // The curriculum picker's lesson start (shared by both hero styles). A quick
  // test run is capped to 3 scenes (teaching + interactive + quiz — the
  // smallest shape the lesson mix still guarantees), so repeated platform
  // tests cost a fraction of a full 8-scene lesson.
  const handleCurriculumGenerate: ComponentProps<typeof CurriculumLessonPicker>['onGenerate'] =
    async ({ prepared, testRun }) => {
      const started = await handleGenerate({
        requirement: prepared.requirement,
        skillIds: prepared.skillIds,
        // Each picked method needs a teaching slide before its scene, so a
        // lesson with many methods gets a higher ceiling than the usual 8.
        maxScenes: testRun ? 3 : Math.max(8, lessonMethods.methods.length * 2 + 2),
        sourceVisuals: prepared.visuals,
        interactive: true,
        requirementPrepared: true,
      });
      if (!started) throw new Error(t('curriculum.generationFailed'));
    };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (canGenerate && !preparingGenerate) handleGenerate();
    }
  };

  // One toolbar element for both hero styles (only one hero is mounted).
  const generationToolbar = (
    <GenerationToolbar
      courseMaterials={courseMaterials.materials}
      onCourseMaterialsAdd={(files) => void addCourseMaterials(files)}
      onCourseMaterialRemove={removeCourseMaterial}
      onCourseMaterialRetry={(id) => {
        if (!preparingGenerate) courseMaterials.retry(id);
      }}
      onCourseMaterialPages={(id, pages) => {
        if (!preparingGenerate) courseMaterials.selectPages(id, pages);
      }}
      onPdfError={setMaterialNotice}
      materialNotice={materialNotice}
      onMaterialClose={clearMaterialNotice}
      materialsLocked={preparingGenerate}
      onSettingsOpen={(section) => {
        setSettingsSection(section);
        setSettingsOpen(true);
      }}
    />
  );

  // The voxel prompt box keeps the attach trigger one fixed shape and lists the
  // attached materials as tokens of its own.
  const voxelGenerationToolbar = (
    <GenerationToolbar
      courseMaterials={courseMaterials.materials}
      onCourseMaterialsAdd={(files) => void addCourseMaterials(files)}
      onCourseMaterialRemove={removeCourseMaterial}
      onCourseMaterialRetry={(id) => {
        if (!preparingGenerate) courseMaterials.retry(id);
      }}
      onCourseMaterialPages={(id, pages) => {
        if (!preparingGenerate) courseMaterials.selectPages(id, pages);
      }}
      onPdfError={setMaterialNotice}
      materialNotice={materialNotice}
      onMaterialClose={clearMaterialNotice}
      materialsLocked={preparingGenerate}
      onSettingsOpen={(section) => {
        setSettingsSection(section);
        setSettingsOpen(true);
      }}
      triggerLabel={t('home.composer.attachShort')}
    />
  );

  // Why Create is not lit yet, in the order a teacher would fix it.
  const createDisabledReason = canGenerate
    ? null
    : !form.requirement.trim()
      ? t('home.ctaHint')
      : !hasUsableProvider
        ? t('home.composer.needModel')
        : courseMaterials.materials.some((entry) => entry.status === 'failed')
          ? t('home.composer.materialFailed')
          : courseMaterials.materials.some((entry) => entry.status === 'select-pages')
            ? t('home.composer.choosePages')
            : !courseMaterials.allReady
              ? t('home.composer.waitMaterials')
              : null;

  const methodsLibraryButton = (triggerLabel?: string) => (
    <LessonMethodsButton
      value={lessonMethods.methods}
      onToggle={lessonMethods.toggle}
      onClear={() => lessonMethods.setMethods([])}
      disabled={preparingGenerate}
      triggerLabel={triggerLabel}
    />
  );

  return (
    <div
      data-testid="home-page"
      data-embedded={embedded || undefined}
      className={cn(
        'w-full flex flex-col items-center overflow-x-clip',
        embedded ? 'min-h-full shrink-0' : 'min-h-[100dvh]',
        // The voxel style forces the app's own dark palette inside the page
        // (its literal dark: utilities) and layers the world's tokens on top.
        // Its hero carries no page padding: it is the world's first viewport,
        // laid out in design pixels (components/home/voxel-hero.tsx).
        styleTheme === 'voxel'
          ? 'voxel-page dark aurora-home'
          : 'aurora-home p-4 pt-16 md:p-8 md:pt-16',
      )}
    >
      {/* The living voxel world renders behind everything in the voxel style. */}
      {styleTheme === 'voxel' && <WorldScene />}
      <input
        ref={fileInputRef}
        type="file"
        accept=".zip"
        onChange={handleFileChange}
        className="hidden"
      />
      {PPTX_IMPORT_ENABLED && (
        <input
          ref={pptxFileInputRef}
          type="file"
          accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
          onChange={handlePptxFileChange}
          className="hidden"
        />
      )}
      {/* ═══ Aurora topbar ═══ (the workspace shell brings its own chrome) */}
      {!embedded && (
      <header
        ref={toolbarRef}
        className="aurora-home-topbar fixed top-0 inset-x-0 z-50 flex items-center justify-between gap-4 px-4 md:px-8"
      >
        <div className="aurora-brand-group flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => router.push('/')}
            className="aurora-brand cursor-pointer"
            aria-label="Alostad"
          >
            <AlostadLogo size="md" />
          </button>
        </div>

        <div className="aurora-utilities flex items-center gap-1">
          {/* Language Selector */}
          <LanguageSwitcher onOpen={() => setThemeOpen(false)} />

          <AccountMenu
            onOpenUsage={() => {
              setSettingsSection('general');
              setSettingsOpen(true);
            }}
          />

          <div className="aurora-div w-[1px] h-4" />

          {/* Style Selector — Aurora (the app's own design) or Minecraft voxel
              world. Independent from light/dark: the voxel style is a world of
              its own and keeps the theme setting for what it does not reskin. */}
          <div className="relative">
            <button
              onClick={() => setStyleOpen(!styleOpen)}
              aria-label={t('settings.styleDesc')}
              title={t('settings.styleDesc')}
              className="p-2 rounded-full text-gray-400 dark:text-gray-500 hover:bg-white dark:hover:bg-gray-700 hover:text-gray-800 dark:hover:text-gray-200 hover:shadow-sm transition-all"
            >
              {styleTheme === 'voxel' ? (
                <Pickaxe className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
            </button>
            {styleOpen && (
              <div className="absolute top-full mt-2 right-0 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden z-50 min-w-[160px]">
                <button
                  onClick={() => {
                    setStyleTheme('aurora');
                    setStyleOpen(false);
                  }}
                  className={cn(
                    'w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex items-center gap-2',
                    styleTheme === 'aurora' &&
                      'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
                  )}
                >
                  <Sparkles className="w-4 h-4" />
                  {t('settings.styleOptions.aurora')}
                  {styleTheme === 'aurora' && <Check className="w-3.5 h-3.5 ms-auto" />}
                </button>
                <button
                  onClick={() => {
                    setStyleTheme('voxel');
                    setStyleOpen(false);
                  }}
                  className={cn(
                    'w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex items-center gap-2',
                    styleTheme === 'voxel' &&
                      'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
                  )}
                >
                  <Pickaxe className="w-4 h-4" />
                  {t('settings.styleOptions.minecraft')}
                  {styleTheme === 'voxel' && <Check className="w-3.5 h-3.5 ms-auto" />}
                </button>
              </div>
            )}
          </div>

          <div className="aurora-div w-[1px] h-4" />

          {/* Theme Selector */}
          <div className="relative">
            <button
              aria-label={t('settings.theme')}
              onClick={() => {
                setThemeOpen(!themeOpen);
              }}
              className="p-2 rounded-full text-gray-400 dark:text-gray-500 hover:bg-white dark:hover:bg-gray-700 hover:text-gray-800 dark:hover:text-gray-200 hover:shadow-sm transition-all"
            >
              {theme === 'light' && <Sun className="w-4 h-4" />}
              {theme === 'dark' && <Moon className="w-4 h-4" />}
              {theme === 'system' && <Monitor className="w-4 h-4" />}
            </button>
            {themeOpen && (
              <div className="absolute top-full mt-2 right-0 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden z-50 min-w-[140px]">
                <button
                  onClick={() => {
                    setTheme('light');
                    setThemeOpen(false);
                  }}
                  className={cn(
                    'w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex items-center gap-2',
                    theme === 'light' &&
                      'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
                  )}
                >
                  <Sun className="w-4 h-4" />
                  {t('settings.themeOptions.light')}
                </button>
                <button
                  onClick={() => {
                    setTheme('dark');
                    setThemeOpen(false);
                  }}
                  className={cn(
                    'w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex items-center gap-2',
                    theme === 'dark' &&
                      'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
                  )}
                >
                  <Moon className="w-4 h-4" />
                  {t('settings.themeOptions.dark')}
                </button>
                <button
                  onClick={() => {
                    setTheme('system');
                    setThemeOpen(false);
                  }}
                  className={cn(
                    'w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex items-center gap-2',
                    theme === 'system' &&
                      'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
                  )}
                >
                  <Monitor className="w-4 h-4" />
                  {t('settings.themeOptions.system')}
                </button>
              </div>
            )}
          </div>

          <div className="w-[1px] h-4 bg-gray-200 dark:bg-gray-700" />

          {/* Settings Button */}
          <div className="relative">
            <button
              aria-label={t('settings.title')}
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-full text-gray-400 dark:text-gray-500 hover:bg-white dark:hover:bg-gray-700 hover:text-gray-800 dark:hover:text-gray-200 hover:shadow-sm transition-all group"
            >
              <Settings className="w-4 h-4 group-hover:rotate-90 transition-transform duration-500" />
            </button>
          </div>
        </div>
      </header>
      )}
      <SettingsDialog
        open={settingsOpen}
        onOpenChange={(open) => {
          setSettingsOpen(open);
          if (!open) setSettingsSection(undefined);
        }}
        initialSection={settingsSection}
      />

      {/* ═══ Background Decor ═══ */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute top-0 left-1/4 w-96 h-96 bg-[#2f3b96]/12 rounded-full blur-3xl animate-pulse"
          style={{ animationDuration: '4s' }}
        />
        <div
          className="absolute bottom-0 right-1/4 w-96 h-96 bg-[#f4796b]/12 rounded-full blur-3xl animate-pulse"
          style={{ animationDuration: '6s' }}
        />
      </div>

      {/* ═══ Hero section ═══
          Voxel style: the world's own hero (components/home/voxel-hero.tsx) —
          the 3d-final-ver design in design pixels, with the composer controls
          as the design's chips. Aurora keeps the original hero. */}
      {styleTheme === 'voxel' ? (
        <VoxelHero
          requirement={form.requirement}
          onRequirementChange={(value) => updateForm('requirement', value)}
          onKeyDown={handleKeyDown}
          canGenerate={canGenerate}
          preparing={preparingGenerate}
          onGenerate={() => void handleGenerate()}
          error={error}
          disabledReason={createDisabledReason}
          toolbarSlot={voxelGenerationToolbar}
          learnerSlot={
            <LearnerOptionsButton
              value={learner}
              onChange={updateLearner}
              disabled={preparingGenerate}
              triggerLabel={t('home.chipControls')}
            />
          }
          skillsSlot={
            <SkillPicker
              value={selectedSkills}
              onChange={setSelectedSkills}
              disabled={preparingGenerate}
              triggerLabel={t('home.chipLessonHelp')}
            />
          }
          speechSlot={
            <SpeechButton
              size="md"
              onTranscription={(text) => {
                setForm((prev) => {
                  const next = prev.requirement + (prev.requirement ? ' ' : '') + text;
                  return { ...prev, requirement: next };
                });
              }}
            />
          }
          curriculumSlot={
            <CurriculumLessonPicker
              disabled={preparingGenerate}
              triggerLabel={t('home.chipUploadClass')}
              triggerShortLabel={t('home.composer.curriculumShort')}
              onGenerate={handleCurriculumGenerate}
            />
          }
          methods={lessonMethods.methods}
          onToggleMethod={lessonMethods.toggle}
          methodsLibrarySlot={methodsLibraryButton(t('lessonMethods.barOpen'))}
          methodsTokenSlot={methodsLibraryButton(t('lessonMethods.trigger'))}
          methodsDisabled={preparingGenerate}
          skills={selectedSkills.map((skill) => ({
            id: skill.id,
            label: skill.title ?? skill.name,
          }))}
          onRemoveSkill={(id) =>
            setSelectedSkills((current) => current.filter((entry) => entry.id !== id))
          }
          materials={courseMaterials.materials}
          onRemoveMaterial={removeCourseMaterial}
          materialsLocked={preparingGenerate}
          learnerSummary={learnerOptionsSummary(learner, t)}
          onOpenChat={embedded ? onOpenChat : undefined}
        />
      ) : (
      <div
        className={cn(
          'aurora-hero relative z-20 w-full max-w-[1240px] flex flex-col items-center',
          heroEnter('fade-in slide-in-from-bottom-5 duration-600'),
        )}
      >
        <span className="aurora-kicker">
          <span className="aurora-kicker-dot" />
          {t('home.badge')}
        </span>

        <h1 className="aurora-hero-title">{t('home.slogan')}</h1>

        {/* ── Unified input area ── */}
        <div
          className={cn(
            'w-full flex justify-center',
            heroEnter('fade-in zoom-in-97 duration-300 delay-350'),
          )}
        >
          <div className="aurora-composer w-full max-w-[820px]">
            {/* Textarea */}
            <textarea
              ref={textareaRef}
              data-testid="home-requirement"
              placeholder={t('upload.requirementPlaceholder')}
              className="w-full resize-none border-0 bg-transparent px-4 pt-4 pb-2 text-[13px] leading-relaxed placeholder:text-muted-foreground/40 focus:outline-none min-h-[140px] max-h-[300px]"
              value={form.requirement}
              onChange={(e) => updateForm('requirement', e.target.value)}
              onKeyDown={handleKeyDown}
              rows={4}
            />

            {selectedSkills.length > 0 && (
              <div className="flex flex-wrap gap-1 px-4 pb-2">
                {selectedSkills.map((skill) => (
                  <span
                    key={skill.id}
                    className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/8 px-2 py-0.5 text-[10px] text-primary"
                  >
                    <Sparkles className="size-3" />
                    {skill.title ?? skill.name}
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedSkills((current) =>
                          current.filter((entry) => entry.id !== skill.id),
                        )
                      }
                      disabled={preparingGenerate}
                      className="rounded-full p-0.5 hover:bg-primary/15 disabled:opacity-40"
                      aria-label={t('toolbar.removeSkill', { name: skill.title ?? skill.name })}
                    >
                      <X className="size-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <LessonMethodChips
              methods={lessonMethods.methods}
              onRemove={lessonMethods.toggle}
              className="px-4 pb-2"
            />

            {/* Toolbar row */}
            <div className="aurora-composer-actions px-3 pb-3 flex flex-wrap items-end gap-2">
              <div className="aurora-composer-tools-wrap flex-1 min-w-0">
                {generationToolbar}
              </div>

              {methodsLibraryButton()}

              <SkillPicker
                value={selectedSkills}
                onChange={setSelectedSkills}
                disabled={preparingGenerate}
              />

              {/* Learner & teaching style: who the lesson serves, support
                  needs, and which style leads (classic / interactive / game /
                  animation). Folds the old interactive toggle into one
                  control; the run input carries the picks to every step. */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <LearnerOptionsButton
                    value={learner}
                    onChange={updateLearner}
                    disabled={preparingGenerate}
                  />
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs">
                  {t('composerLearner.trigger')}
                </TooltipContent>
              </Tooltip>

              {/* Voice input */}
              <SpeechButton
                size="md"
                onTranscription={(text) => {
                  setForm((prev) => {
                    const next = prev.requirement + (prev.requirement ? ' ' : '') + text;
                    return { ...prev, requirement: next };
                  });
                }}
              />

              {/* Send button */}
              <button
                data-testid="home-generate"
                onClick={() => void handleGenerate()}
                disabled={!canGenerate || preparingGenerate}
                className={cn(
                  'home-send shrink-0 h-8 rounded-lg flex items-center justify-center gap-1.5 transition-all px-3',
                  canGenerate && !preparingGenerate
                    ? 'bg-primary text-primary-foreground hover:opacity-90 shadow-sm cursor-pointer'
                    : 'bg-muted text-muted-foreground/40 cursor-not-allowed',
                )}
              >
                <span className="text-xs font-medium">
                  {preparingGenerate ? t('stage.generating') : t('toolbar.enterClassroom')}
                </span>
                {preparingGenerate ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <ArrowUp className="size-3.5" />
                )}
              </button>
            </div>
          </div>
        </div>

        <CurriculumLessonPicker
          disabled={preparingGenerate}
          onGenerate={handleCurriculumGenerate}
        />

        {showVocationalTestUi && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="mt-2 flex w-full justify-start px-1"
          >
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.vocationalTestMode}
                  onClick={() => updateForm('vocationalTestMode', !form.vocationalTestMode)}
                  className={cn(
                    'inline-flex h-7 items-center gap-2 rounded-full border px-2.5 text-[11px] font-medium transition-colors',
                    form.vocationalTestMode
                      ? 'border-cyan-400/70 bg-cyan-50 text-cyan-700 shadow-[0_0_10px_rgba(6,182,212,0.16)] dark:bg-cyan-950/40 dark:text-cyan-300'
                      : 'border-border/70 bg-background/70 text-muted-foreground hover:border-cyan-300/60 hover:text-cyan-700 dark:hover:text-cyan-300',
                  )}
                >
                  <span className="rounded-full bg-cyan-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-normal text-cyan-700 dark:bg-cyan-900/45 dark:text-cyan-300">
                    测试功能
                  </span>
                  <Sparkles className="size-3.5" />
                  <span>职教任务</span>
                  <span
                    className={cn(
                      'relative h-3.5 w-6 rounded-full transition-colors',
                      form.vocationalTestMode ? 'bg-cyan-500' : 'bg-muted-foreground/25',
                    )}
                  >
                    <span
                      className={cn(
                        'absolute left-0.5 top-0.5 size-2.5 rounded-full bg-white transition-transform',
                        form.vocationalTestMode ? 'translate-x-2.5' : 'translate-x-0',
                      )}
                    />
                  </span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                从当前输入框提交职教实操训练测试
              </TooltipContent>
            </Tooltip>
          </motion.div>
        )}

        {/* ── Error ── */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="home-error mt-3 w-full p-3 bg-destructive/10 border border-destructive/20 rounded-lg"
            >
              <p className="text-sm text-destructive">{error}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      )}

      {/* ═══ Recent classrooms — collapsible ═══ */}
      {/* The library action bar is always present: it carries the New-folder /
          import / search actions, so a brand-new user with zero courses and
          zero folders can still create the first folder or import. One stable
          action surface across root, folder, and empty. Until the library and
          folder reads resolve, the section shows a skeleton of its own layout
          (server-rendered, so it is on screen before the page's scripts run).
          In the voxel style the wrapper is also the night panel the hero's
          scroll indicator targets (#w3-library): the world stays fixed behind
          and the library scrolls over it (app/world3d.css). */}
      <div
        id={styleTheme === 'voxel' ? 'w3-library' : undefined}
        className={cn(
          'w-full flex flex-col items-center',
          styleTheme === 'voxel' && 'w3-library-wrap',
        )}
      >
      <div
        data-testid="home-library-inline"
        className="aurora-library relative z-10 mt-10 w-full max-w-6xl flex flex-col items-center"
      >
        {/* Trigger — divider-line with centered text. Fixed height keeps the
              bar geometrically stable when the New-folder action or the folder
              path appears/disappears (entering vs leaving a folder). */}
        <div className="home-library-actions group w-full flex items-center gap-4 h-9">
          <div className="flex-1 h-px bg-border/40 group-hover:bg-border/70 transition-colors" />
          <div className="shrink-0 flex items-center gap-3 text-[13px] text-muted-foreground/60 select-none">
            <button
              onClick={() => {
                if (currentFolderId) setCurrentFolderId(undefined);
                else persistRecentOpen(!recentOpen);
              }}
              className="flex items-center gap-2 hover:text-foreground/70 transition-colors cursor-pointer"
            >
              <Clock className="size-3.5" />
              {t('classroom.recentClassrooms')}
              {currentFolder && (
                <>
                  <ChevronRight className="size-3 opacity-40" />
                  <span className="text-foreground/80 truncate max-w-[160px]">
                    {currentFolder.name}
                  </span>
                </>
              )}
              {hydrated ? (
                <span className="text-[11px] tabular-nums opacity-60">
                  {currentFolder ? currentFolderClassrooms.length : classrooms.length}
                </span>
              ) : (
                <span
                  aria-hidden
                  className="h-3 w-4 rounded-sm bg-slate-200/70 dark:bg-slate-700/50 animate-pulse"
                />
              )}
              <motion.div
                animate={{ rotate: recentOpen ? 180 : 0 }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
              >
                <ChevronDown className="size-3.5" />
              </motion.div>
            </button>

            {/* Search toggle — icon that expands into an input in place */}
            <AnimatePresence initial={false}>
              {!searchOpen ? (
                <motion.button
                  key="search-icon"
                  ref={searchButtonRef}
                  type="button"
                  aria-label={t('classroom.searchAriaLabel')}
                  onClick={() => {
                    setSearchOpen(true);
                    if (!recentOpen) persistRecentOpen(true);
                    requestAnimationFrame(() => searchInputRef.current?.focus());
                  }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.12, ease: 'easeOut' }}
                  className="flex items-center justify-center size-6 rounded-full text-muted-foreground/50 hover:text-foreground/70 hover:bg-muted/50 transition-colors cursor-pointer"
                >
                  <Search className="size-3.5" />
                </motion.button>
              ) : (
                <motion.div
                  key="search-input"
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 200 }}
                  exit={{ opacity: 0, width: 0 }}
                  transition={{ duration: 0.18, ease: [0.25, 0.1, 0.25, 1] }}
                  className="overflow-hidden"
                >
                  <InputGroup
                    className={cn(
                      'h-7 text-[12px] rounded-full bg-muted/40 border-transparent shadow-none',
                      'transition-colors',
                      'hover:bg-muted/60',
                      'has-[[data-slot=input-group-control]:focus-visible]:bg-muted/60',
                      'has-[[data-slot=input-group-control]:focus-visible]:border-transparent',
                      'has-[[data-slot=input-group-control]:focus-visible]:ring-0',
                    )}
                  >
                    <InputGroupInput
                      ref={searchInputRef}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          if (searchQuery) {
                            setSearchQuery('');
                          } else {
                            setSearchOpen(false);
                            requestAnimationFrame(() => searchButtonRef.current?.focus());
                          }
                        }
                      }}
                      onBlur={() => {
                        if (!searchQuery) {
                          setSearchOpen(false);
                        }
                      }}
                      placeholder={t('classroom.searchPlaceholder')}
                      aria-label={t('classroom.searchAriaLabel')}
                      className="h-7 pl-3 placeholder:text-muted-foreground/50"
                    />
                    {searchQuery && (
                      <InputGroupButton
                        size="icon-xs"
                        aria-label={t('classroom.clearSearch')}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setSearchQuery('');
                          searchInputRef.current?.focus();
                        }}
                      >
                        <X />
                      </InputGroupButton>
                    )}
                  </InputGroup>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              data-testid="home-course-import"
              onClick={triggerImport}
              disabled={importing}
              className="group/import grid grid-cols-[auto_0fr] hover:grid-cols-[auto_1fr] items-center gap-1 rounded-full px-1.5 py-0.5 text-[12px] text-muted-foreground/35 hover:text-muted-foreground/70 hover:bg-muted/50 transition-all duration-200 cursor-pointer"
            >
              <Upload className="size-3" />
              <span className="overflow-hidden opacity-0 group-hover/import:opacity-100 transition-opacity duration-200 whitespace-nowrap">
                {t('import.classroom')}
              </span>
            </button>
            {PPTX_IMPORT_ENABLED && (
              <button
                onClick={triggerPptxFileSelect}
                disabled={pptxImporting}
                className="group/import-pptx grid grid-cols-[auto_0fr] hover:grid-cols-[auto_1fr] items-center gap-1 rounded-full px-1.5 py-0.5 text-[12px] text-muted-foreground/35 hover:text-muted-foreground/70 hover:bg-muted/50 transition-all duration-200 cursor-pointer"
              >
                <Presentation className="size-3" />
                <span className="overflow-hidden opacity-0 group-hover/import-pptx:opacity-100 transition-opacity duration-200 whitespace-nowrap">
                  {t('import.pptx')}
                </span>
              </button>
            )}
            {/* New folder — round icon button, matches the import/upload affordances. */}
            {!currentFolderId && !isSearching && (
              <button
                type="button"
                onClick={() => {
                  if (!recentOpen) persistRecentOpen(true);
                  setNewFolderOpen(true);
                }}
                aria-label={t('classroom.newFolderTitle')}
                title={t('classroom.newFolderTitle')}
                className="inline-flex items-center justify-center size-7 rounded-full bg-muted/40 text-muted-foreground ring-1 ring-border/50 hover:bg-muted hover:text-foreground hover:ring-border transition-[background-color,color,box-shadow] cursor-pointer"
              >
                <FolderPlus className="size-3.5" />
              </button>
            )}
          </div>
          <div className="flex-1 h-px bg-border/40 group-hover:bg-border/70 transition-colors" />
        </div>

        {/* Expandable content. Present from the first render, so it does not
              play its expand animation then: the server-rendered skeleton must
              be visible without the page's scripts. */}
        <AnimatePresence initial={false}>
          {recentOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
              className="w-full overflow-hidden"
            >
              {!hydrated ? (
                <LibrarySkeleton />
              ) : folders.length === 0 && classrooms.length === 0 && pendingRuns.length === 0 ? (
                <div className="pt-8 pb-2 text-center text-[13px] text-muted-foreground/60">
                  {t('classroom.emptyLibraryHint')}
                </div>
              ) : !isSearching && currentFolderId && currentFolderClassrooms.length === 0 ? (
                // Empty folder: hint directly below the centered path bar.
                <div className="pt-8 text-center">
                  <p className="text-[14px] text-muted-foreground">
                    {t('classroom.emptyFolderHint')}
                  </p>
                </div>
              ) : isSearching && filteredClassrooms.length === 0 ? (
                <div className="pt-8 pb-2 text-center text-[13px] text-muted-foreground/60">
                  {t('classroom.searchEmpty')}
                </div>
              ) : (
                <div className="pt-8">
                  {/* Breadcrumb — shown only while searching (the folder path
                        already lives in the centered header above). */}
                  {isSearching && (
                    <div className="mb-4 flex items-center gap-1.5 text-[13px] text-muted-foreground">
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentFolderId(undefined);
                          setSearchQuery('');
                          setSearchOpen(false);
                        }}
                        className="hover:text-foreground transition-colors"
                      >
                        {t('classroom.recentClassrooms')}
                      </button>
                      <ChevronRight className="size-3.5" />
                      <span className="text-foreground font-medium">
                        {t('classroom.searchResults')}
                      </span>
                      <span className="ml-1.5 text-[12px] text-muted-foreground tabular-nums">
                        ({filteredClassrooms.length})
                      </span>
                    </div>
                  )}

                  {/* No entrance when the grid first appears: it takes the
                      skeleton's place, and fading or staggering it in would
                      flash an empty section in between. Switching views (and
                      cards added later) still animate. */}
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={
                        isSearching
                          ? 'search'
                          : currentFolderId
                            ? `folder-${currentFolderId}`
                            : 'root'
                      }
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2 }}
                      className="aurora-shelf grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-8"
                    >
                      {/* Root + non-search: render folder tiles first. */}
                      {!isSearching &&
                        currentFolderId === undefined &&
                        folders.map((folder, i) => (
                          <motion.div
                            key={folder.id}
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.04, duration: 0.35, ease: 'easeOut' }}
                          >
                            <FolderCard
                              folder={folder}
                              courseCount={courseCountByFolder.get(folder.id) ?? 0}
                              covers={folderCovers.get(folder.id)?.covers ?? []}
                              coverCandidates={folderCovers.get(folder.id)?.candidates ?? []}
                              requestThumbnail={requestThumbnail}
                              onOpen={() => setCurrentFolderId(folder.id)}
                              onRename={handleRenameFolder(folder)}
                              onDelete={(mode) => confirmDeleteFolder(folder, mode)}
                              onDropCourse={(stageId) => handleMoveCourse(stageId, folder.id)}
                            />
                          </motion.div>
                        ))}

                      {/* Courses still being generated, before their course exists. */}
                      {showPendingRuns &&
                        pendingRuns.map((run) => (
                          <motion.div
                            key={run.id}
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.35, ease: 'easeOut' }}
                          >
                            <ClassroomCard
                              classroom={pendingRunListItem(run)}
                              formatDate={formatDate}
                              runStatus={courseRunStatus(run)}
                              pendingCourse
                              onDelete={handleDelete}
                              onRename={handleRename}
                              confirmingDelete={pendingDeleteId === run.id}
                              onConfirmDelete={() => confirmDelete(run.id)}
                              onCancelDelete={() => setPendingDeleteId(null)}
                              onClick={() => router.push(courseRunHref(run))}
                            />
                          </motion.div>
                        ))}

                      {/* Course tiles for the active view. */}
                      {visibleClassrooms.map((classroom, i) => (
                        <motion.div
                          key={classroom.id}
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.04, duration: 0.35, ease: 'easeOut' }}
                        >
                          <ClassroomCard
                            classroom={classroom}
                            cover={thumbnails[classroom.id]}
                            requestThumbnail={requestThumbnail}
                            formatDate={formatDate}
                            runStatus={(() => {
                              const run = runByStageId.get(classroom.id);
                              return run ? courseRunStatus(run) : null;
                            })()}
                            onDelete={handleDelete}
                            onRename={handleRename}
                            confirmingDelete={pendingDeleteId === classroom.id}
                            onConfirmDelete={() => confirmDelete(classroom.id)}
                            onCancelDelete={() => setPendingDeleteId(null)}
                            onClick={() => {
                              const run = runByStageId.get(classroom.id);
                              router.push(run ? courseRunHref(run) : `/classroom/${classroom.id}`);
                            }}
                            overlay={
                              <>
                                <MoveToFolderMenu
                                  folders={folders}
                                  currentFolderId={classroom.folderId}
                                  onMove={(folderId) => handleMoveCourse(classroom.id, folderId)}
                                  onCreateAndMove={handleCreateAndMove(classroom.id)}
                                />
                                {/* Search view: show the owning folder as a badge. */}
                                {isSearching && classroom.folderId && (
                                  <span className="absolute bottom-2 left-2 z-10 inline-flex items-center gap-1 rounded-md bg-violet-500/80 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm pointer-events-none">
                                    <Folder className="size-2.5" />
                                    {folderNameById.get(classroom.folderId) ?? ''}
                                  </span>
                                )}
                              </>
                            }
                          />
                        </motion.div>
                      ))}
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      </div>

      {/* Folder dialogs — mounted at the top level so they are reachable even
          while the Recent section is collapsed or the course list is empty. */}
      <NewFolderDialog
        open={newFolderOpen}
        onOpenChange={(open) => {
          setNewFolderOpen(open);
          if (!open) setCreateAndMoveTarget(null);
        }}
        folders={folders}
        onCreate={handleCreateFolder}
      />

      {/* Footer — flows with content, at the very end: the name, the
          WhatsApp contact and the developer credit (both open a new tab). */}
      <footer
        data-testid="home-footer"
        className="aurora-footer mt-auto flex flex-wrap items-center justify-center gap-x-1 pt-12 pb-4 text-center text-xs text-muted-foreground/60"
      >
        <span className="px-1">Alostad الأستاذ</span>
        <span aria-hidden="true">·</span>
        <a
          href={ALOSTAD_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('home.footer.whatsappLinkLabel')}
          data-testid="home-footer-whatsapp"
          className="home-footer-link inline-flex min-h-11 items-center gap-1 rounded-md px-1.5"
        >
          <WhatsAppIcon className="size-3.5" />
          {t('home.footer.contactWhatsapp')}
        </a>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1 px-1">
          {t('home.footer.developedBy')}
          <a
            href={ALOSTAD_DEVELOPER_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('home.footer.developerLinkLabel')}
            data-testid="home-footer-developer"
            dir="ltr"
            className="home-footer-link inline-flex min-h-11 items-center rounded-md px-1 font-semibold"
          >
            {ALOSTAD_DEVELOPER_NAME}
          </a>
        </span>
      </footer>
    </div>
  );
}

// ─── Classroom Card — clean, minimal style ──────────────────────
/** A card for a run whose course does not exist yet. */
function pendingRunListItem(run: RunSnapshot): StageListItem {
  return {
    id: run.id,
    name: pendingCourseName(run),
    sceneCount: run.progress.scenesCompleted,
    createdAt: Date.parse(run.createdAt),
    updatedAt: Date.parse(run.updatedAt),
    interactiveMode: run.input.interactive,
    taskEngineMode: run.input.taskEngine,
  };
}

function ClassroomCard({
  classroom,
  cover,
  requestThumbnail,
  formatDate,
  runStatus = null,
  pendingCourse = false,
  overlay,
  onDelete,
  onRename,
  confirmingDelete,
  onConfirmDelete,
  onCancelDelete,
  onClick,
}: {
  classroom: StageListItem;
  /** The course's cover; null when it has none, undefined until loaded. */
  cover?: CourseThumbnail | null;
  /** Loads the thumbnail while the card is near the viewport (absent: nothing to load). */
  requestThumbnail?: (stageId: string, version: number) => () => void;
  formatDate: (ts: number) => string;
  /** The state of the run generating this course, while it runs. */
  runStatus?: CourseRunStatus | null;
  /** The card is a run whose course does not exist yet: it can only be opened or deleted. */
  pendingCourse?: boolean;
  /** Extra absolutely-positioned layers over the thumbnail (move menu, badges). */
  overlay?: React.ReactNode;
  onDelete: (id: string, e: React.MouseEvent) => void;
  onRename: (id: string, newName: string) => void;
  confirmingDelete: boolean;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  onClick: () => void;
}) {
  const { t } = useI18n();
  const thumbRef = useRef<HTMLDivElement>(null);
  const [thumbWidth, setThumbWidth] = useState(0);
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const nameInputRef = useRef<HTMLInputElement>(null);
  const nearViewport = useNearViewport(thumbRef);

  useEffect(() => {
    if (!nearViewport || !requestThumbnail) return;
    return requestThumbnail(classroom.id, classroom.updatedAt);
  }, [nearViewport, requestThumbnail, classroom.id, classroom.updatedAt]);

  useEffect(() => {
    const el = thumbRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setThumbWidth(Math.round(entry.contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (editing) nameInputRef.current?.focus();
  }, [editing]);

  const isTaskEngineMode = classroom.taskEngineMode === true;
  const showModeBadge = classroom.interactiveMode || isTaskEngineMode;
  const ModeBadgeIcon = isTaskEngineMode ? Sparkles : Atom;
  const modeBadgeLabel = isTaskEngineMode ? 'Vocational Mode' : t('toolbar.interactiveModeLabel');

  const startRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setNameDraft(classroom.name);
    setEditing(true);
  };

  const commitRename = () => {
    if (!editing) return;
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== classroom.name) {
      onRename(classroom.id, trimmed);
    }
    setEditing(false);
  };

  return (
    <div
      className="aurora-lesson group cursor-pointer"
      onClick={confirmingDelete ? undefined : onClick}
      draggable={!confirmingDelete && !editing && !pendingCourse}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/stage-id', classroom.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragEnd={() => {
        // Notify folder cards to clear any lingering drop highlight (Escape-
        // cancelled drags may not fire dragleave on every target).
        window.dispatchEvent(new CustomEvent('course-drag-end'));
      }}
    >
      {/* Thumbnail — large radius, no border, subtle bg */}
      <div
        ref={thumbRef}
        className="aurora-cover relative w-full aspect-[16/9] rounded-2xl bg-slate-100 dark:bg-slate-800/80 overflow-hidden transition-transform duration-200 group-hover:scale-[1.02]"
      >
        {cover && (cover.kind === 'interactive' || thumbWidth > 0) ? (
          cover.kind === 'slide' ? (
            <SlideThumbnail
              slide={cover.slide}
              size={thumbWidth}
              viewportSize={cover.slide.viewportSize ?? 1000}
              viewportRatio={cover.slide.viewportRatio ?? 0.5625}
            />
          ) : (
            <LiveInteractiveCover
              scene={cover.scene}
              size={thumbWidth}
              visible={nearViewport && thumbWidth > 0}
            />
          )
        ) : cover || (cover === undefined && requestThumbnail) ? (
          // Still loading, or loaded and waiting for the card's width.
          <ThumbnailSkeleton />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="size-12 rounded-2xl bg-gradient-to-br from-violet-100 to-blue-100 dark:from-violet-900/30 dark:to-blue-900/30 flex items-center justify-center">
              <span className="text-xl opacity-50">📄</span>
            </div>
          </div>
        )}

        {showModeBadge && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                aria-label={modeBadgeLabel}
                onClick={(e) => e.stopPropagation()}
                className={cn(
                  'absolute bottom-2 left-2 inline-flex items-center justify-center size-5 rounded-full bg-white/70 dark:bg-slate-900/60 backdrop-blur-sm shadow-sm z-10',
                  isTaskEngineMode
                    ? 'text-amber-600 dark:text-amber-300 ring-1 ring-amber-500/35'
                    : 'text-cyan-600 dark:text-cyan-300 ring-1 ring-cyan-500/30',
                )}
              >
                <ModeBadgeIcon className="size-3" />
              </span>
            </TooltipTrigger>
            {/* Negative sideOffset compensates for the global Tooltip Arrow's
                rotate-45 bounding box, which Radix reserves as spacing. */}
            <TooltipContent
              side="top"
              align="start"
              sideOffset={-4}
              collisionPadding={0}
              className="text-xs"
            >
              {modeBadgeLabel}
            </TooltipContent>
          </Tooltip>
        )}

        {/* Delete — top-right, only on hover */}
        <AnimatePresence>
          {!confirmingDelete && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <Button
                size="icon"
                variant="ghost"
                className="absolute top-2 right-2 size-7 opacity-0 group-hover:opacity-100 transition-opacity bg-black/30 hover:bg-destructive/80 text-white hover:text-white backdrop-blur-sm rounded-full"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(classroom.id, e);
                }}
              >
                <Trash2 className="size-3.5" />
              </Button>
              {!pendingCourse && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="absolute top-2 right-11 size-7 opacity-0 group-hover:opacity-100 transition-opacity bg-black/30 hover:bg-black/50 text-white hover:text-white backdrop-blur-sm rounded-full"
                  onClick={startRename}
                >
                  <Pencil className="size-3.5" />
                </Button>
              )}
              {overlay}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Inline delete confirmation overlay */}
        <AnimatePresence>
          {confirmingDelete && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/50 backdrop-blur-[6px]"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="text-[13px] font-medium text-white/90">
                {t('classroom.deleteConfirmTitle')}?
              </span>
              <div className="flex gap-2">
                <button
                  className="px-3.5 py-1 rounded-lg text-[12px] font-medium bg-white/15 text-white/80 hover:bg-white/25 backdrop-blur-sm transition-colors"
                  onClick={onCancelDelete}
                >
                  {t('common.cancel')}
                </button>
                <button
                  className="px-3.5 py-1 rounded-lg text-[12px] font-medium bg-red-500/90 text-white hover:bg-red-500 transition-colors"
                  onClick={onConfirmDelete}
                >
                  {t('classroom.delete')}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Info — outside the thumbnail */}
      <div className="aurora-lesson-meta mt-2.5 px-1 flex items-center gap-2">
        {runStatus ? (
          <CourseRunStatusLabel status={runStatus} />
        ) : (
          <span className="aurora-lesson-badge shrink-0 inline-flex items-center rounded-full bg-violet-100 dark:bg-violet-900/30 px-2 py-0.5 text-[11px] font-medium text-violet-600 dark:text-violet-400">
            {classroom.sceneCount} {t('classroom.slides')} · {formatDate(classroom.updatedAt)}
          </span>
        )}
        {editing ? (
          <div className="flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
            <input
              ref={nameInputRef}
              data-home-course-rename
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                }
                if (e.key === 'Enter') commitRename();
                if (e.key === 'Escape') setEditing(false);
              }}
              onBlur={commitRename}
              maxLength={100}
              placeholder={t('classroom.renamePlaceholder')}
              className="w-full bg-transparent border-b border-violet-400/60 text-[15px] font-medium text-foreground/90 outline-none placeholder:text-muted-foreground/40"
            />
          </div>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <p
                className="aurora-lesson-title font-medium text-[15px] truncate text-foreground/90 min-w-0 cursor-text"
                onDoubleClick={pendingCourse ? undefined : startRename}
              >
                {classroom.name}
              </p>
            </TooltipTrigger>
            <TooltipContent
              side="bottom"
              sideOffset={4}
              className="!max-w-[min(90vw,32rem)] break-words whitespace-normal"
            >
              <div className="flex items-center gap-1.5">
                <span className="break-all">{classroom.name}</span>
                <button
                  className="shrink-0 p-0.5 rounded hover:bg-foreground/10 transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigator.clipboard.writeText(classroom.name);
                    toast.success(t('classroom.nameCopied'));
                  }}
                >
                  <Copy className="size-3 opacity-60" />
                </button>
              </div>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

/** The classic home, rendered at `/` whenever the workbench entry is off (see `app/page.tsx`). */
export function ClassicHomePage(props: HomePageProps = {}) {
  return <HomePage {...props} />;
}
