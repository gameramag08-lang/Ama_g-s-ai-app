import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Edit3,
  Eye,
  EyeOff,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Film,
  FolderOpen,
  LayoutDashboard,
  Lightbulb,
  MessageSquarePlus,
  Pin,
  PinOff,
  Play,
  RefreshCw,
  Rocket,
  RotateCcw,
  ScanLine,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
  MessageSquareText,
} from 'lucide-react';
import type {
  AINote,
  AppTab,
  Assessment,
  AssistantFocusMode,
  Classroom,
  Learner,
  TestFocusMode,
} from '../types/ama';
import {AboutCreatorView} from './AboutCreatorView';

export type HubWidgetId =
  | 'favourites'
  | 'stats'
  | 'quickActions'
  | 'recentActivity'
  | 'inspiration'
  | 'projectTour'
  | 'creatorSummary';

interface HubPreferences {
  pinnedIds: string[];
  widgetOrder: HubWidgetId[];
  hiddenWidgets: HubWidgetId[];
}

const DEFAULT_HUB_ORDER: HubWidgetId[] = [
  'favourites',
  'stats',
  'quickActions',
  'recentActivity',
  'inspiration',
  'projectTour',
  'creatorSummary',
];

const WIDGET_LABELS: Record<HubWidgetId, string> = {
  favourites: 'Pinned Favourites',
  stats: 'Workspace Statistics',
  quickActions: 'Quick-Action Tools',
  recentActivity: 'Recent Activity & Documents',
  inspiration: 'Daily Teaching Inspiration',
  projectTour: 'Interactive Project Tour & FAQs',
  creatorSummary: 'About the Creator',
};

interface QuickActionDef {
  id: string;
  tab: AppTab;
  title: string;
  subtitle: string;
  description: string;
  cta: string;
  tooltip: string;
  requiresInternet?: boolean;
  testFocus?: TestFocusMode;
  assistantFocus?: AssistantFocusMode;
  icon: React.ComponentType<{className?: string}>;
}

const QUICK_ACTIONS: QuickActionDef[] = [
  {
    id: 'marks-scanner',
    tab: 'scanner',
    title: 'Smart Marks Scanner',
    subtitle: 'Optical Capture',
    description:
      'Scan printed or handwritten paper mark sheets with your camera and extract learner scores cleanly.',
    cta: 'Open Scanner',
    tooltip: 'Capture or upload mark sheets to extract learner scores',
    requiresInternet: true,
    icon: ScanLine,
  },
  {
    id: 'test-generator',
    tab: 'tests',
    testFocus: 'test',
    title: 'AI Test Generator',
    subtitle: 'Assessments & Exams',
    description:
      'Create balanced tests and examinations with point allocations and export Student and Teacher PDFs.',
    cta: 'Create Test',
    tooltip: 'Generate full tests and exam papers with AI',
    requiresInternet: true,
    icon: FileText,
  },
  {
    id: 'lesson-creator',
    tab: 'assistant',
    assistantFocus: {category: 'lesson', lessonSubTab: 'scanner'},
    title: 'Lesson Plan Creator',
    subtitle: 'Layout-Preserving Plans',
    description:
      'Scan an existing lesson plan photo, PDF, or Word document to keep its layout—or draft a new plan.',
    cta: 'Plan Lesson',
    tooltip: 'Create lesson plans or scan templates while preserving layout',
    requiresInternet: true,
    icon: BookOpen,
  },
  {
    id: 'memorandum-generator',
    tab: 'tests',
    testFocus: 'memorandum',
    title: 'Memorandum Generator',
    subtitle: 'Marking Guidelines',
    description:
      'Produce detailed marking guidelines, worked answers, and structured teacher answer keys.',
    cta: 'Build Memo',
    tooltip: 'Create memorandums and marking keys',
    requiresInternet: true,
    icon: ClipboardCheck,
  },
  {
    id: 'worksheet-generator',
    tab: 'tests',
    testFocus: 'worksheet',
    title: 'Worksheet Generator',
    subtitle: 'Classroom Practice',
    description:
      'Generate targeted topic practice worksheets for classwork or homework with printable sheets.',
    cta: 'Make Worksheet',
    tooltip: 'Generate printable classroom worksheets',
    requiresInternet: true,
    icon: FilePlus2,
  },
  {
    id: 'mark-calculator',
    tab: 'excel',
    title: 'Smart Mark Calculator',
    subtitle: 'Dynamic Excel Studio',
    description:
      'Enter scores to compute percentages, pass rates, and cohort averages and download .xlsx or PDFs.',
    cta: 'Open Calculator',
    tooltip: 'Calculate learner marks, averages, and Excel spreadsheets offline',
    icon: Calculator,
  },
  {
    id: 'report-comments',
    tab: 'assistant',
    assistantFocus: {category: 'feedback'},
    title: 'Report Comment Generator',
    subtitle: 'Learner Feedback',
    description:
      'Draft thoughtful, constructive report card comments and parent feedback tailored to performance.',
    cta: 'Draft Comments',
    tooltip: 'Write constructive learner report comments',
    requiresInternet: true,
    icon: MessageSquareText,
  },
  {
    id: 'ai-assistant',
    tab: 'companion',
    title: 'AMA_G AI Assistant',
    subtitle: 'Chat, Voice & Live Talking',
    description:
      'Open your intelligent teaching companion for AI Chat, Voice-to-Chat, Live Talking, Teaching Coach, and Guided Tours.',
    cta: 'Open AI Companion',
    tooltip: 'Open AMA_G AI Assistant (Chat, Voice, Live Talking & Coach)',
    requiresInternet: true,
    icon: Sparkles,
  },
];

interface TeachingTip {
  topic: string;
  tip: string;
}

const DAILY_INSPIRATIONS: TeachingTip[] = [
  {
    topic: '2-Minute Exit Check',
    tip: 'End lessons with one quick check question so you can spot misconceptions before moving on tomorrow.',
  },
  {
    topic: 'Balanced Assessment Mix',
    tip: 'Pair recall items with one real-world problem-solving task so every learner can show deeper understanding.',
  },
  {
    topic: 'Actionable Feedback',
    tip: 'When writing report comments, name one clear strength alongside one specific next step the learner can practice this week.',
  },
  {
    topic: 'Save Prep Time',
    tip: 'Photograph your school’s existing lesson plan format once in Lesson Plan Creator and reuse that exact table layout for future topics.',
  },
  {
    topic: 'Peer Explanation',
    tip: 'Let learners explain their working steps to a partner for three minutes—teaching a concept aloud locks in mastery.',
  },
  {
    topic: 'Early Check-Ins',
    tip: 'Review class pass-rate averages right after quizzes in Smart Mark Calculator to spot topics worth a 10-minute warm-up recap.',
  },
];

interface ProjectPillar {
  id: string;
  tab: AppTab;
  label: string;
  title: string;
  overview: string;
  steps: {step: string; title: string; detail: string}[];
  previewTitle: string;
  previewRows: {label: string; value: string}[];
  ctaLabel: string;
  icon: React.ComponentType<{className?: string}>;
}

const PROJECT_PILLARS: ProjectPillar[] = [
  {
    id: 'scanner-tour',
    tab: 'scanner',
    label: '01 · Optical Scanner',
    title: 'Turn Paper Mark Sheets Into Structured Scores in Seconds',
    overview:
      'AMA_G AI reads paper mark sheets straight from your camera or uploaded photo and maps each learner score cleanly for verification.',
    steps: [
      {step: 'Step 1', title: 'Capture or Upload Sheet', detail: 'Point your camera at any printed or handwritten mark sheet.'},
      {step: 'Step 2', title: 'Verify Extracted Marks', detail: 'Review learner codes, names, and marks side-by-side.'},
      {step: 'Step 3', title: 'Send Straight to Excel', detail: 'Move verified scores directly into the Smart Mark Calculator.'},
    ],
    previewTitle: 'Optical Extraction Workflow',
    previewRows: [
      {label: 'Supported Inputs', value: 'Camera Photo · JPG · PNG · WebP'},
      {label: 'Output Format', value: 'Verified Scores + Live Percentages'},
      {label: 'Next Step', value: 'One-Click Excel (.xlsx) Export'},
    ],
    ctaLabel: 'Try Marks Scanner',
    icon: ScanLine,
  },
  {
    id: 'excel-tour',
    tab: 'excel',
    label: '02 · Mark Calculator & Excel',
    title: 'Dynamic Spreadsheet Gradebooks With Instant .xlsx & PDF Exports',
    overview:
      'Edit marks inline, calculate automatic percentages, pass rates, and cohort statistics, and download formatted Excel workbooks or PDF mark summaries anytime—even offline.',
    steps: [
      {step: 'Step 1', title: 'Load Roster or Scanned Sheet', detail: 'Start from a class roster, scanned marks, or a blank sheet.'},
      {step: 'Step 2', title: 'Live Calculations', detail: 'Percentages, grades, and class averages update automatically.'},
      {step: 'Step 3', title: 'Export Multi-Sheet Excel or PDF', detail: 'Download clean workbooks on desktop, tablet, or phone.'},
    ],
    previewTitle: 'Workbook Highlights',
    previewRows: [
      {label: 'Sheets Included', value: 'Learner Marks + Class Summary'},
      {label: 'Offline Editing', value: 'Saved locally & synced automatically'},
      {label: 'Exports', value: 'Excel (.xlsx) & Printable PDF'},
    ],
    ctaLabel: 'Open Mark Calculator',
    icon: FileSpreadsheet,
  },
  {
    id: 'tests-tour',
    tab: 'tests',
    label: '03 · Tests, Memos & Worksheets',
    title: 'Curriculum-Aligned Tests, Memorandums & Practice Worksheets',
    overview:
      'Specify your subject, topic, grade level, difficulty, and question mix—AMA_G AI builds tests, worksheets, and marking memorandums ready to download as Student and Teacher Key PDFs.',
    steps: [
      {step: 'Step 1', title: 'Set Subject & Style', detail: 'Choose Test, Memorandum, or Worksheet mode and question counts.'},
      {step: 'Step 2', title: 'Review Questions & Key', detail: 'Inspect every question, mark allocation, and marking rubric.'},
      {step: 'Step 3', title: 'Download Separate PDFs', detail: 'Export clean Student Sheets and Teacher Memorandums.'},
    ],
    previewTitle: 'Printable Outputs',
    previewRows: [
      {label: 'Student Copy', value: 'Clean Questions Only (Answers Hidden)'},
      {label: 'Teacher Memorandum', value: 'Full Solutions + Marking Guidelines'},
      {label: 'Save & Reopen', value: 'Stored Safely in Your Library'},
    ],
    ctaLabel: 'Open Test Generator',
    icon: FileText,
  },
  {
    id: 'upcoming-tour',
    tab: 'roadmap',
    label: '04 · Upcoming Features & Video',
    title: 'Upcoming Features, Explainer Video (.mp4) & Teacher Suggestions',
    overview:
      'Watch the full narrated MP4 explainer video inside Upcoming Features, preview planned parent and classroom tools, and tell us which app changes or new features you need most.',
    steps: [
      {step: 'MP4 Video', title: 'Watch the Explainer Video', detail: 'Jump directly to any feature chapter or download the HD video.'},
      {step: 'Coming Soon', title: 'Preview Planned Tools', detail: 'See parent communication, results privacy rules, and virtual meetings.'},
      {step: 'Suggestions', title: 'Request Changes & Features', detail: 'Share what teachers need most to shape upcoming updates.'},
    ],
    previewTitle: 'Upcoming Highlights',
    previewRows: [
      {label: 'Explainer Video', value: 'HD MP4 Inside Upcoming Features'},
      {label: 'Teacher Input', value: 'Feature Suggestions & Priority Voting'},
      {label: 'Offline Ready', value: 'Dashboard, Mark Calculator & Drafts'},
    ],
    ctaLabel: 'Open Upcoming Features',
    icon: Rocket,
  },
  {
    id: 'security-tour',
    tab: 'dashboard',
    label: '05 · Privacy & Sync',
    title: 'Protected Educator Accounts & Encrypted Cloud Sync',
    overview:
      'Every educator signs in with a verified Google account. Classrooms, learner rosters, lesson plans, and mark sheets are strictly isolated per owner.',
    steps: [
      {step: 'Step 1', title: 'Owner-Isolated Records', detail: 'Security rules ensure only you access your classroom records.'},
      {step: 'Step 2', title: 'Server-Side AI Proxy', detail: 'AI keys stay securely on the server.'},
      {step: 'Step 3', title: 'Private Offline Queue', detail: 'Local drafts clear cleanly on sign-out.'},
    ],
    previewTitle: 'Privacy Controls',
    previewRows: [
      {label: 'Account Scope', value: 'Strict Per-Educator Access'},
      {label: 'AI Key Safety', value: 'Server-Side Only'},
      {label: 'Offline Cleanup', value: 'Wiped Automatically on Sign-Out'},
    ],
    ctaLabel: 'Open Teacher Dashboard',
    icon: ShieldCheck,
  },
];

const PROJECT_FAQS = [
  {
    id: 'faq-free',
    question: 'Is AMA_G AI free to use and share during Early Access?',
    answer:
      'Yes. Educators can sign in, share the intro link with colleagues, watch the explainer video, and suggest upcoming features free with no card required.',
  },
  {
    id: 'faq-offline',
    question: 'Which parts of AMA_G AI work offline?',
    answer:
      'The installed app shell, Teacher Dashboard, Smart Mark Calculator (Excel Studio), and PDF/Excel exports work offline. Edits queue locally per account and sync automatically when reconnected.',
  },
  {
    id: 'faq-layout',
    question: 'Does the Lesson Plan Creator keep my school’s original table layout?',
    answer:
      'Yes. When you photograph or upload an existing printed, handwritten, PDF, or Word lesson plan, AMA_G AI extracts its tables, columns, headings, orientation, and spacing so you can edit or generate new content in that same format.',
  },
];

interface WorkspaceLauncherProps {
  userId?: string | null;
  teacherName?: string | null;
  isSignedIn: boolean;
  isOnline: boolean;
  isSharedVisit?: boolean;
  isLoadingWorkspace?: boolean;
  classes: Classroom[];
  learners: Learner[];
  assessments: Assessment[];
  aiNotes: AINote[];
  onChooseSection: (
    tab: AppTab,
    options?: {
      assessment?: Assessment;
      note?: AINote;
      testFocus?: TestFocusMode;
      assistantFocus?: AssistantFocusMode;
    }
  ) => void;
  onRenameAssessment?: (assessment: Assessment, newTitle: string) => Promise<void>;
  onDeleteAssessment?: (id: string) => Promise<void>;
  onRenameNote?: (note: AINote, newTitle: string) => Promise<void>;
  onDeleteNote?: (id: string) => Promise<void>;
  coachEnabled?: boolean;
  onStartTour?: (tourId: 'full-app') => void;
  onOpenIntroVideo?: (which: 'tutorial' | 'early_access') => void;
  onSignIn: () => void;
  onOpenShareModal: () => void;
  onDismissSharedBanner?: () => void;
}

function getTimeGreeting(name?: string | null): string {
  const hour = new Date().getHours();
  const prefix =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const cleanName = name?.trim() || 'Educator';
  return `${prefix}, ${cleanName}!`;
}

function getDocTimestamp(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof value === 'object') {
    const maybe = value as {toMillis?: () => number; seconds?: number};
    if (typeof maybe.toMillis === 'function') return maybe.toMillis();
    if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  }
  return 0;
}

function loadHubPrefs(uid?: string | null): HubPreferences {
  const fallback: HubPreferences = {
    pinnedIds: ['marks-scanner', 'test-generator', 'lesson-creator', 'mark-calculator'],
    widgetOrder: DEFAULT_HUB_ORDER,
    hiddenWidgets: [],
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(`amag_hub_prefs_v1_${uid || 'guest'}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<HubPreferences>;
    const validOrder = Array.isArray(parsed.widgetOrder)
      ? parsed.widgetOrder.filter((w): w is HubWidgetId => DEFAULT_HUB_ORDER.includes(w))
      : [];
    const mergedOrder = [
      ...validOrder,
      ...DEFAULT_HUB_ORDER.filter((w) => !validOrder.includes(w)),
    ];
    return {
      pinnedIds: Array.isArray(parsed.pinnedIds)
        ? parsed.pinnedIds.filter((id) => QUICK_ACTIONS.some((q) => q.id === id))
        : fallback.pinnedIds,
      widgetOrder: mergedOrder,
      hiddenWidgets: Array.isArray(parsed.hiddenWidgets)
        ? parsed.hiddenWidgets.filter((w): w is HubWidgetId => DEFAULT_HUB_ORDER.includes(w))
        : [],
    };
  } catch {
    return fallback;
  }
}

type ActivityCategory = 'all' | 'lesson' | 'test_memo' | 'worksheet' | 'marks';

interface UnifiedDocumentItem {
  key: string;
  kind: 'assessment' | 'note';
  id: string;
  title: string;
  subtitle: string;
  categoryLabel: string;
  filterBucket: Exclude<ActivityCategory, 'all'>;
  sortTime: number;
  assessment?: Assessment;
  note?: AINote;
}

export const WorkspaceLauncher: React.FC<WorkspaceLauncherProps> = ({
  userId,
  teacherName,
  isSignedIn,
  isOnline,
  isSharedVisit = false,
  isLoadingWorkspace = false,
  classes,
  learners,
  assessments,
  aiNotes,
  onChooseSection,
  onRenameAssessment,
  onDeleteAssessment,
  onRenameNote,
  onDeleteNote,
  coachEnabled = true,
  onStartTour,
  onOpenIntroVideo,
  onSignIn,
  onOpenShareModal,
  onDismissSharedBanner,
}) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const tourSectionRef = useRef<HTMLElement | null>(null);

  const [hubPrefs, setHubPrefs] = useState<HubPreferences>(() => loadHubPrefs(userId));
  const [customizingHub, setCustomizingHub] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState<ActivityCategory>('all');
  const [tipIndex, setTipIndex] = useState(() => new Date().getDate() % DAILY_INSPIRATIONS.length);
  const [tipRefreshing, setTipRefreshing] = useState(false);

  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [busyDocKey, setBusyDocKey] = useState<string | null>(null);
  const [hubFeedback, setHubFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(
    null
  );

  const [activePillarId, setActivePillarId] = useState<string>(PROJECT_PILLARS[0].id);
  const [openFaqId, setOpenFaqId] = useState<string | null>(PROJECT_FAQS[0].id);

  useEffect(() => {
    setHubPrefs(loadHubPrefs(userId));
  }, [userId]);

  const persistHubPrefs = (next: HubPreferences) => {
    setHubPrefs(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          `amag_hub_prefs_v1_${userId || 'guest'}`,
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage errors
      }
    }
  };

  const showToast = (type: 'success' | 'error', text: string) => {
    setHubFeedback({type, text});
    window.setTimeout(() => {
      setHubFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  // Real statistics computed strictly from saved user data
  const stats = useMemo(() => {
    const testsCount = assessments.filter((a) => a.type === 'generated_test').length;
    const marksCount = assessments.filter(
      (a) => a.type === 'marks_sheet' || a.type === 'excel_workbook'
    ).length;
    const lessonPlansCount = aiNotes.filter((n) => n.category === 'lesson').length;
    const totalDocuments = assessments.length + aiNotes.length;
    return {
      totalDocuments,
      testsCount,
      lessonPlansCount,
      marksCount,
      recentCount: totalDocuments,
    };
  }, [assessments, aiNotes]);

  // Unified real document list for Recent Activity & Search Everything
  const unifiedDocs = useMemo<UnifiedDocumentItem[]>(() => {
    const items: UnifiedDocumentItem[] = [];

    for (const a of assessments) {
      const isTest = a.type === 'generated_test';
      const looksLikeWorksheet = isTest && a.title.toLowerCase().includes('worksheet');
      items.push({
        key: `asmt:${a.id}`,
        kind: 'assessment',
        id: a.id,
        title: a.title,
        subtitle: `${a.subject}${a.gradeLevel ? ` · ${a.gradeLevel}` : ''} · ${
          isTest
            ? `${a.questions?.length || 0} items`
            : `${a.entries?.length || 0} learner marks`
        }`,
        categoryLabel: looksLikeWorksheet
          ? 'Worksheet'
          : isTest
            ? 'Test & Memo'
            : 'Marks Sheet',
        filterBucket: looksLikeWorksheet ? 'worksheet' : isTest ? 'test_memo' : 'marks',
        sortTime:
          getDocTimestamp(a.updatedAt) || getDocTimestamp(a.createdAt) || 1,
        assessment: a,
      });
    }

    for (const n of aiNotes) {
      const label =
        n.category === 'lesson'
          ? 'Lesson Plan'
          : n.category === 'rubric'
            ? 'Memorandum / Rubric'
            : n.category === 'feedback'
              ? 'Report Comment'
              : 'Teaching Note';
      const bucket: Exclude<ActivityCategory, 'all'> =
        n.category === 'lesson'
          ? 'lesson'
          : n.category === 'rubric'
            ? 'test_memo'
            : 'lesson';
      items.push({
        key: `note:${n.id}`,
        kind: 'note',
        id: n.id,
        title: n.title,
        subtitle: `${label} · Saved in Library`,
        categoryLabel: label,
        filterBucket: bucket,
        sortTime:
          getDocTimestamp(n.updatedAt) || getDocTimestamp(n.createdAt) || 1,
        note: n,
      });
    }

    return items.sort((a, b) => b.sortTime - a.sortTime);
  }, [assessments, aiNotes]);

  const filteredActivity = useMemo(() => {
    const list =
      activityFilter === 'all'
        ? unifiedDocs
        : unifiedDocs.filter((d) => d.filterBucket === activityFilter);
    return list.slice(0, 8);
  }, [unifiedDocs, activityFilter]);

  // Global search results (features + saved documents + classes)
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;

    const extraPages: {
      id: string;
      title: string;
      subtitle: string;
      tab: AppTab;
    }[] = [
      {id: 'nav-companion', title: 'AMA_G AI Assistant', subtitle: 'AI Chat, Voice to Chat, Live Talking & Coach', tab: 'companion'},
      {id: 'nav-roadmap', title: 'Upcoming Features, Video & Suggestions', subtitle: 'MP4 explainer video, coming soon tools & teacher suggestions', tab: 'roadmap'},
      {id: 'nav-dashboard', title: 'Teacher Dashboard', subtitle: 'Classrooms & learner rosters', tab: 'dashboard'},
      {id: 'nav-about', title: 'About Lucas Amagola', subtitle: 'Creator profile · K.S.S. · Walvis Bay', tab: 'about'},
      {id: 'nav-settings', title: 'Settings & Narrator', subtitle: 'Voice controls & welcome replay', tab: 'settings'},
    ];

    const matchingFeatures = QUICK_ACTIONS.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.subtitle.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q)
    );
    const matchingPages = extraPages.filter(
      (p) =>
        p.title.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q)
    );
    const matchingDocs = unifiedDocs.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.subtitle.toLowerCase().includes(q) ||
        d.categoryLabel.toLowerCase().includes(q)
    );
    const matchingClasses = classes.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.gradeLevel.toLowerCase().includes(q)
    );

    return {
      features: matchingFeatures,
      pages: matchingPages,
      docs: matchingDocs.slice(0, 8),
      classes: matchingClasses.slice(0, 5),
      total:
        matchingFeatures.length +
        matchingPages.length +
        matchingDocs.length +
        matchingClasses.length,
    };
  }, [searchQuery, unifiedDocs, classes]);

  const activePillar =
    PROJECT_PILLARS.find((p) => p.id === activePillarId) ?? PROJECT_PILLARS[0];
  const ActivePillarIcon = activePillar.icon;

  const pinnedActions = useMemo(
    () => QUICK_ACTIONS.filter((a) => hubPrefs.pinnedIds.includes(a.id)),
    [hubPrefs.pinnedIds]
  );

  const togglePinAction = (id: string) => {
    const exists = hubPrefs.pinnedIds.includes(id);
    const nextPinned = exists
      ? hubPrefs.pinnedIds.filter((x) => x !== id)
      : [...hubPrefs.pinnedIds, id];
    persistHubPrefs({...hubPrefs, pinnedIds: nextPinned});
    showToast('success', exists ? 'Removed from Favourites.' : 'Pinned to Favourites.');
  };

  const toggleWidgetVisibility = (id: HubWidgetId) => {
    const hidden = hubPrefs.hiddenWidgets.includes(id)
      ? hubPrefs.hiddenWidgets.filter((x) => x !== id)
      : [...hubPrefs.hiddenWidgets, id];
    persistHubPrefs({...hubPrefs, hiddenWidgets: hidden});
  };

  const moveWidget = (id: HubWidgetId, dir: 'up' | 'down') => {
    const order = [...hubPrefs.widgetOrder];
    const idx = order.indexOf(id);
    if (idx === -1) return;
    const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= order.length) return;
    const temp = order[swapIdx];
    order[swapIdx] = order[idx];
    order[idx] = temp;
    persistHubPrefs({...hubPrefs, widgetOrder: order});
  };

  const resetHubLayout = () => {
    persistHubPrefs({
      pinnedIds: ['marks-scanner', 'test-generator', 'lesson-creator', 'mark-calculator'],
      widgetOrder: DEFAULT_HUB_ORDER,
      hiddenWidgets: [],
    });
    showToast('success', 'Workspace Hub layout restored to default.');
  };

  const handleOpenUnifiedDoc = (docItem: UnifiedDocumentItem) => {
    if (docItem.kind === 'assessment' && docItem.assessment) {
      onChooseSection(
        docItem.assessment.type === 'generated_test' ? 'tests' : 'excel',
        {assessment: docItem.assessment}
      );
      return;
    }
    if (docItem.kind === 'note' && docItem.note) {
      onChooseSection('assistant', {note: docItem.note});
    }
  };

  const handleCommitRename = async (docItem: UnifiedDocumentItem) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      showToast('error', 'Please enter a valid title.');
      return;
    }
    setBusyDocKey(docItem.key);
    try {
      if (docItem.kind === 'assessment' && docItem.assessment && onRenameAssessment) {
        await onRenameAssessment(docItem.assessment, trimmed);
      } else if (docItem.kind === 'note' && docItem.note && onRenameNote) {
        await onRenameNote(docItem.note, trimmed);
      }
      setRenamingKey(null);
      showToast('success', `Renamed to "${trimmed}".`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to rename document.');
    } finally {
      setBusyDocKey(null);
    }
  };

  const handleConfirmDelete = async (docItem: UnifiedDocumentItem) => {
    setBusyDocKey(docItem.key);
    try {
      if (docItem.kind === 'assessment' && onDeleteAssessment) {
        await onDeleteAssessment(docItem.id);
      } else if (docItem.kind === 'note' && onDeleteNote) {
        await onDeleteNote(docItem.id);
      }
      setConfirmDeleteKey(null);
      showToast('success', `"${docItem.title}" deleted.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to delete document.');
    } finally {
      setBusyDocKey(null);
    }
  };

  const handleRefreshTip = () => {
    setTipRefreshing(true);
    setTipIndex((prev) => (prev + 1) % DAILY_INSPIRATIONS.length);
    window.setTimeout(() => setTipRefreshing(false), 380);
  };

  const scrollHorizontal = (direction: 'left' | 'right') => {
    if (!scrollerRef.current) return;
    scrollerRef.current.scrollBy({
      left: direction === 'right' ? 360 : -360,
      behavior: 'smooth',
    });
  };

  const scrollToTour = () => {
    tourSectionRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  const currentTip = DAILY_INSPIRATIONS[tipIndex];

  const renderWidget = (widgetId: HubWidgetId) => {
    if (hubPrefs.hiddenWidgets.includes(widgetId)) return null;

    switch (widgetId) {
      case 'favourites': {
        if (pinnedActions.length === 0) return null;
        return (
          <section key="favourites" className="space-y-3 animate-view-enter">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Pin className="w-4 h-4 text-sky-300" />
                <h2 className="text-base sm:text-lg font-bold text-white">
                  Pinned Quick Access
                </h2>
              </div>
              <span className="text-xs text-zinc-400">
                {pinnedActions.length} pinned
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {pinnedActions.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={`pin-${item.id}`}
                    type="button"
                    title={item.tooltip}
                    onClick={() =>
                      onChooseSection(item.tab, {
                        testFocus: item.testFocus,
                        assistantFocus: item.assistantFocus,
                      })
                    }
                    className="glass-obsidian glass-interactive-blue text-left rounded-2xl p-4 flex items-center justify-between gap-3 cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500/20 via-zinc-800 to-zinc-950 border border-sky-400/25 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 text-sky-200" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                        <p className="text-xs text-zinc-400 truncate">{item.subtitle}</p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-zinc-400 shrink-0 transition-transform group-hover:translate-x-1 group-hover:text-sky-200" />
                  </button>
                );
              })}
            </div>
          </section>
        );
      }

      case 'stats': {
        return (
          <section key="stats" className="glass-obsidian glass-blue-glow rounded-3xl p-6 space-y-5 animate-view-enter">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-sky-300/90">Live Workspace Overview</p>
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  Workspace Statistics
                </h2>
              </div>
              {isLoadingWorkspace && (
                <span className="inline-flex items-center gap-1.5 text-xs text-sky-200">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Syncing records...
                </span>
              )}
            </div>

            {!isSignedIn ? (
              <div className="rounded-2xl border border-zinc-800 bg-black/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs sm:text-sm text-zinc-300">
                  Sign in with your Google educator account to track your real saved tests, lesson plans, mark sheets, and classroom activity.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="silver-cta rounded-xl px-4 py-2.5 text-xs font-semibold min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign In to Sync Stats
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                  <div className="rounded-2xl border border-zinc-800 bg-black/50 p-4 space-y-1">
                    <p className="text-xs text-zinc-400">Total documents</p>
                    <p className="font-mono-tabular text-2xl font-bold text-white">
                      {stats.totalDocuments}
                    </p>
                    <p className="text-[11px] text-zinc-500">All saved items</p>
                  </div>
                  <div className="rounded-2xl border border-zinc-800 bg-black/50 p-4 space-y-1">
                    <p className="text-xs text-zinc-400">Tests generated</p>
                    <p className="font-mono-tabular text-2xl font-bold text-white">
                      {stats.testsCount}
                    </p>
                    <p className="text-[11px] text-zinc-500">Tests &amp; memos</p>
                  </div>
                  <div className="rounded-2xl border border-zinc-800 bg-black/50 p-4 space-y-1">
                    <p className="text-xs text-zinc-400">Lesson plans</p>
                    <p className="font-mono-tabular text-2xl font-bold text-white">
                      {stats.lessonPlansCount}
                    </p>
                    <p className="text-[11px] text-zinc-500">Saved plans &amp; layouts</p>
                  </div>
                  <div className="rounded-2xl border border-zinc-800 bg-black/50 p-4 space-y-1">
                    <p className="text-xs text-zinc-400">Marks sheets</p>
                    <p className="font-mono-tabular text-2xl font-bold text-white">
                      {stats.marksCount}
                    </p>
                    <p className="text-[11px] text-zinc-500">Processed sheets</p>
                  </div>
                  <div className="rounded-2xl border border-zinc-800 bg-black/50 p-4 space-y-1 col-span-2 sm:col-span-1">
                    <p className="text-xs text-zinc-400">Recent activities</p>
                    <p className="font-mono-tabular text-2xl font-bold text-sky-200">
                      {stats.recentCount}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {classes.length} classes · {learners.length} learners
                    </p>
                  </div>
                </div>

                {stats.totalDocuments === 0 && (
                  <div className="rounded-2xl border border-sky-500/20 bg-sky-950/20 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs sm:text-sm text-zinc-200">
                      Welcome! You haven&rsquo;t saved any documents yet. Start by scanning a mark sheet, generating a test, or creating a lesson plan below.
                    </p>
                    <button
                      type="button"
                      onClick={() => onChooseSection('tests', {testFocus: 'test'})}
                      className="rounded-xl border border-sky-400/35 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-sky-100 hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Create First Test
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        );
      }

      case 'quickActions': {
        return (
          <section key="quickActions" data-tour="hub-quick-actions" className="space-y-4 animate-view-enter">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  Interactive Quick Actions
                </h2>
                <p className="text-xs sm:text-sm text-zinc-400">
                  Swipe sideways on mobile or click any card to launch that tool. Use the pin button to save favourites.
                </p>
              </div>
              <div className="flex md:hidden items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollHorizontal('left')}
                  aria-label="Scroll tools left"
                  className="w-10 h-10 rounded-xl border border-zinc-700 bg-zinc-900/80 text-zinc-200 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollHorizontal('right')}
                  aria-label="Scroll tools right"
                  className="w-10 h-10 rounded-xl border border-zinc-700 bg-zinc-900/80 text-zinc-200 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div
              ref={scrollerRef}
              className="flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto md:overflow-visible snap-x snap-mandatory pb-2 scroll-smooth"
            >
              {QUICK_ACTIONS.map((item, idx) => {
                const Icon = item.icon;
                const isPinned = hubPrefs.pinnedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    style={{'--stagger': idx} as React.CSSProperties}
                    className="glass-obsidian glass-interactive-blue animate-card-enter rounded-2xl p-5 min-w-[275px] md:min-w-0 snap-start flex flex-col justify-between gap-4 shrink-0 group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-500/20 via-zinc-800/80 to-zinc-950 border border-sky-400/25 flex items-center justify-center">
                          <Icon className="w-5 h-5 text-sky-200" />
                        </div>
                        <button
                          type="button"
                          onClick={() => togglePinAction(item.id)}
                          title={isPinned ? 'Unpin from Favourites' : 'Pin to Favourites'}
                          aria-label={isPinned ? `Unpin ${item.title}` : `Pin ${item.title}`}
                          className={`w-9 h-9 rounded-lg border flex items-center justify-center transition cursor-pointer ${
                            isPinned
                              ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                              : 'border-zinc-800 bg-black/40 text-zinc-500 hover:text-zinc-200 hover:border-zinc-600'
                          }`}
                        >
                          {isPinned ? (
                            <Pin className="w-4 h-4" />
                          ) : (
                            <PinOff className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      <div className="space-y-1">
                        <p className="text-[11px] font-medium text-sky-300/80">{item.subtitle}</p>
                        <h3 className="text-base font-bold text-white">{item.title}</h3>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      title={item.tooltip}
                      onClick={() =>
                        onChooseSection(item.tab, {
                          testFocus: item.testFocus,
                          assistantFocus: item.assistantFocus,
                        })
                      }
                      className="w-full flex items-center justify-between pt-3 border-t border-zinc-800/80 text-xs font-semibold text-zinc-100 hover:text-sky-200 transition cursor-pointer min-h-[36px]"
                    >
                      <span>
                        {!isOnline && item.requiresInternet ? `${item.cta} (Offline View)` : item.cta}
                      </span>
                      <ArrowRight className="w-4 h-4 text-zinc-300 transition-transform duration-150 group-hover:translate-x-1 group-hover:text-sky-200" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      }

      case 'recentActivity': {
        if (!isSignedIn) return null;
        return (
          <section key="recentActivity" className="glass-obsidian rounded-3xl p-6 space-y-5 animate-view-enter">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-sky-300/90">Your Saved Documents</p>
                <h2 className="text-lg sm:text-xl font-bold text-white">Recent Activity</h2>
                <p className="text-xs text-zinc-400">
                  Reopen, edit, rename, or delete your latest lesson plans, tests, memorandums, worksheets, and mark sheets.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-black/60 border border-zinc-800">
                {(
                  [
                    {id: 'all', label: 'All'},
                    {id: 'lesson', label: 'Lessons'},
                    {id: 'test_memo', label: 'Tests & Memos'},
                    {id: 'worksheet', label: 'Worksheets'},
                    {id: 'marks', label: 'Marks Sheets'},
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setActivityFilter(f.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer min-h-[34px] ${
                      activityFilter === f.id
                        ? 'bg-zinc-100 text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredActivity.length === 0 ? (
              <div className="rounded-2xl border border-zinc-800/80 bg-black/45 p-6 text-center space-y-2">
                <p className="text-sm font-medium text-zinc-200">
                  {unifiedDocs.length === 0
                    ? 'No recent documents saved yet.'
                    : 'No saved documents match this filter.'}
                </p>
                <p className="text-xs text-zinc-400">
                  Saved tests, lesson plans, memorandums, and mark sheets appear here automatically.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-zinc-800/80">
                {filteredActivity.map((docItem) => {
                  const isRenaming = renamingKey === docItem.key;
                  const isDeleting = confirmDeleteKey === docItem.key;
                  const isBusy = busyDocKey === docItem.key;
                  return (
                    <div
                      key={docItem.key}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        {isRenaming ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              className="flex-1 min-w-[200px] rounded-lg border border-sky-400/50 bg-black/70 px-3 py-1.5 text-sm text-white focus:outline-none"
                              aria-label="Rename document title"
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleCommitRename(docItem)}
                              className="silver-cta inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold min-h-[34px] cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingKey(null)}
                              className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 hover:text-white min-h-[34px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2 text-xs text-sky-300/90">
                              <span>{docItem.categoryLabel}</span>
                              <span aria-hidden="true" className="text-zinc-600">·</span>
                              <span className="text-zinc-400 truncate">{docItem.subtitle}</span>
                            </div>
                            <p className="text-sm font-semibold text-white truncate">
                              {docItem.title}
                            </p>
                          </>
                        )}
                      </div>

                      {!isRenaming && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            title="Reopen and edit document"
                            onClick={() => handleOpenUnifiedDoc(docItem)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900/90 hover:border-sky-400/40 hover:bg-zinc-800 px-3 py-1.5 text-xs font-medium text-white min-h-[38px] cursor-pointer"
                          >
                            <FolderOpen className="w-3.5 h-3.5 text-sky-300" />
                            Reopen / Edit
                          </button>

                          <button
                            type="button"
                            title="Rename document"
                            onClick={() => {
                              setConfirmDeleteKey(null);
                              setRenamingKey(docItem.key);
                              setRenameDraft(docItem.title);
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-zinc-800 bg-black/50 hover:border-zinc-600 px-3 py-1.5 text-xs text-zinc-300 hover:text-white min-h-[38px] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Rename
                          </button>

                          {isDeleting ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleConfirmDelete(docItem)}
                                className="rounded-xl border border-red-400/50 bg-red-950/70 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-900/70 min-h-[38px] cursor-pointer"
                              >
                                {isBusy ? 'Deleting...' : 'Confirm Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="rounded-xl border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 min-h-[38px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              title="Delete document"
                              onClick={() => setConfirmDeleteKey(docItem.key)}
                              className="inline-flex items-center gap-1 rounded-xl border border-zinc-800 bg-black/50 hover:border-red-400/40 px-3 py-1.5 text-xs text-zinc-400 hover:text-red-300 min-h-[38px] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      }

      case 'inspiration': {
        return (
          <section
            key="inspiration"
            className="glass-obsidian glass-blue-glow rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-view-enter"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500/20 to-zinc-900 border border-sky-400/30 flex items-center justify-center shrink-0">
                <Lightbulb className="w-5 h-5 text-sky-200" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-sky-300 font-medium">
                  <span>Daily Teaching Inspiration</span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span className="text-zinc-400">{currentTip.topic}</span>
                </div>
                <p className="text-sm text-zinc-200 leading-relaxed max-w-3xl">
                  {currentTip.tip}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRefreshTip}
              title="Show another teaching suggestion"
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 hover:border-sky-400/40 hover:bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-white min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-sky-200 transition-transform duration-300 ${
                  tipRefreshing ? 'rotate-180' : ''
                }`}
              />
              Refresh Suggestion
            </button>
          </section>
        );
      }

      case 'projectTour': {
        return (
          <React.Fragment key="projectTour">
            <section
              ref={tourSectionRef}
              className="glass-obsidian rounded-3xl p-6 sm:p-8 space-y-6 animate-view-enter"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-sky-300/90">
                    Interactive Project Tour
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white">
                    Explore How AMA_G AI Works
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
                    Select any workflow pillar to see how AMA_G AI supports grading, test creation, offline editing, and upcoming classroom features.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onChooseSection('roadmap')}
                    className="silver-cta inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold min-h-[42px] cursor-pointer"
                  >
                    <Film className="w-4 h-4" />
                    Upcoming Features &amp; Video (.mp4)
                  </button>
                  <button
                    type="button"
                    onClick={onOpenShareModal}
                    className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[42px] cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    Share Link
                  </button>
                </div>
              </div>

              <div className="flex gap-2.5 overflow-x-auto pb-2">
                {PROJECT_PILLARS.map((pillar) => {
                  const active = pillar.id === activePillar.id;
                  return (
                    <button
                      key={pillar.id}
                      type="button"
                      onClick={() => setActivePillarId(pillar.id)}
                      className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px] border transition cursor-pointer ${
                        active
                          ? 'bg-zinc-100 text-zinc-950 border-white shadow-sm'
                          : 'bg-black/45 text-zinc-300 border-zinc-800 hover:border-sky-400/40 hover:text-white'
                      }`}
                    >
                      {pillar.label}
                    </button>
                  );
                })}
              </div>

              <div
                key={activePillar.id}
                className="animate-view-enter grid lg:grid-cols-12 gap-6 items-stretch"
              >
                <div className="lg:col-span-7 rounded-2xl border border-zinc-800 bg-black/45 p-6 space-y-6 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-sky-400/30 flex items-center justify-center shrink-0">
                        <ActivePillarIcon className="w-5 h-5 text-sky-200" />
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-white">
                        {activePillar.title}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                      {activePillar.overview}
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    {activePillar.steps.map((s) => (
                      <div
                        key={s.step}
                        className="rounded-xl border border-zinc-800/90 bg-zinc-950/75 p-4 space-y-1.5"
                      >
                        <p className="text-[11px] font-mono-tabular text-sky-300/80">{s.step}</p>
                        <p className="text-sm font-semibold text-white">{s.title}</p>
                        <p className="text-xs text-zinc-400 leading-relaxed">{s.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-900/75 to-black/80 p-6 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <p className="text-xs font-semibold text-zinc-400">
                      {activePillar.previewTitle}
                    </p>
                    <div className="space-y-2.5">
                      {activePillar.previewRows.map((row) => (
                        <div
                          key={row.label}
                          className="rounded-xl border border-zinc-800/90 bg-black/55 px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <span className="text-xs text-zinc-400">{row.label}</span>
                          <span className="text-xs font-mono-tabular font-semibold text-white text-right">
                            {row.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onChooseSection(activePillar.tab)}
                    className="silver-cta w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
                  >
                    {activePillar.ctaLabel}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </section>

            {/* Frequently Asked Questions */}
            <section className="glass-obsidian rounded-3xl p-6 sm:p-8 space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-zinc-400">Questions &amp; Answers</p>
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  Frequently Asked Questions
                </h2>
              </div>
              <div className="space-y-2.5">
                {PROJECT_FAQS.map((faq) => {
                  const isOpen = openFaqId === faq.id;
                  return (
                    <div
                      key={faq.id}
                      className="rounded-2xl border border-zinc-800 bg-black/45 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                        aria-expanded={isOpen}
                        className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-zinc-900/60 transition cursor-pointer min-h-[50px]"
                      >
                        <span className="text-sm font-semibold text-white">{faq.question}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-white' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-4 pt-1 text-xs sm:text-sm text-zinc-300 leading-relaxed border-t border-zinc-800/70">
                          {faq.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </React.Fragment>
        );
      }

      case 'creatorSummary': {
        return (
          <AboutCreatorView
            key="creatorSummary"
            compact
            onOpenFullAbout={() => onChooseSection('about')}
          />
        );
      }
    }
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Shared-Link Welcome Banner */}
      {isSharedVisit && (
        <section className="glass-obsidian glass-blue-glow animate-card-enter rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-sky-300">
              Welcome to AMA_G AI · Shared Project Preview
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-white">
              An Educator Shared AMA_G AI With You
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
              Explore the interactive workspace below to test mark scanning, spreadsheet calculation, test generation, lesson planning, and upcoming educator features.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={scrollToTour}
              className="silver-cta inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
            >
              Explore How It Works
              <ArrowRight className="w-4 h-4" />
            </button>
            {onDismissSharedBanner && (
              <button
                type="button"
                onClick={onDismissSharedBanner}
                aria-label="Dismiss welcome banner"
                className="w-10 h-10 rounded-xl border border-zinc-800 bg-black/40 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* A. Welcome Section with Animated AI Visual */}
      <section className="glass-obsidian glass-blue-glow rounded-3xl overflow-hidden">
        <div className="grid lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-8 p-6 sm:p-9 flex flex-col justify-between gap-6">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChooseSection('roadmap')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/20 transition cursor-pointer"
                >
                  <span>AMA_G AI – Early Access</span>
                  <span className="text-zinc-400">· v0.9.0</span>
                </button>
                <p className="text-xs font-medium text-sky-300/90">
                  {isSignedIn
                    ? `${classes.length} Classrooms · ${learners.length} Learners · ${
                        isOnline ? 'Cloud Sync Active' : 'Offline Mode'
                      }`
                    : 'Educator Workspace · Windows · Android · iPhone · iPad'}
                </p>
              </div>
              <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-tight silver-text-gradient [text-wrap:balance]">
                {getTimeGreeting(isSignedIn ? teacherName : undefined)}
              </h1>
              <p className="text-sm sm:text-base text-zinc-300 max-w-2xl leading-relaxed">
                Welcome to your workspace. What would you like to accomplish today?
              </p>
              {isSignedIn && coachEnabled && (
                <p className="text-xs text-sky-200/85">
                  Teaching Coach: Which grade are you teaching today? Ask AMA_G AI Assistant anytime for test prep, revision exercises, or marking help.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="silver-cta inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  Sign in with Google
                </button>
              )}
              <button
                type="button"
                onClick={() => onChooseSection('companion')}
                className={`${
                  isSignedIn
                    ? 'silver-cta'
                    : 'border border-zinc-700 bg-zinc-900/80 text-zinc-100 hover:bg-zinc-800'
                } inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] transition cursor-pointer`}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                AI Companion
              </button>
              <button
                type="button"
                onClick={() => onChooseSection('scanner')}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-100 hover:bg-zinc-800 hover:border-sky-400/40 transition min-h-[44px] cursor-pointer"
              >
                <ScanLine className="w-4 h-4 shrink-0 text-sky-200" />
                Scan Marks
              </button>
              <button
                type="button"
                onClick={() => onChooseSection('dashboard')}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-100 hover:bg-zinc-800 hover:border-sky-400/40 transition min-h-[44px] cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4 text-sky-200" />
                Dashboard
              </button>
              {onStartTour && (
                <button
                  type="button"
                  onClick={() => onStartTour('full-app')}
                  className="inline-flex items-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/10 px-4 py-2.5 text-xs sm:text-sm font-medium text-sky-100 hover:bg-sky-500/20 transition min-h-[44px] cursor-pointer"
                >
                  Guide Me Through App
                </button>
              )}
              <button
                type="button"
                onClick={() => setCustomizingHub(!customizingHub)}
                title="Customize Hub widgets and order"
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-medium transition min-h-[44px] cursor-pointer ${
                  customizingHub
                    ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                    : 'border-zinc-700 bg-zinc-900/80 text-zinc-200 hover:bg-zinc-800'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                Customize Hub
              </button>
              <button
                type="button"
                onClick={onOpenShareModal}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-200 hover:bg-zinc-800 transition min-h-[44px] cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
            </div>
          </div>

          {/* Animated AI Assistant Visual */}
          <div className="lg:col-span-4 relative min-h-[210px] bg-gradient-to-br from-zinc-900 via-black to-zinc-950 border-t lg:border-t-0 lg:border-l border-zinc-800/80 flex items-center justify-center p-6 overflow-hidden">
            <div className="relative w-40 h-40 flex items-center justify-center">
              <div className="animate-ai-orbit absolute inset-0 rounded-full border border-sky-400/30 border-dashed" />
              <div className="animate-ai-orbit-reverse absolute inset-4 rounded-full border border-zinc-400/25" />
              <div className="animate-ai-pulse w-20 h-20 rounded-full bg-gradient-to-br from-sky-400/25 via-zinc-700/40 to-zinc-950 border border-sky-300/40 shadow-[0_0_40px_rgba(56,189,248,0.22)] flex flex-col items-center justify-center gap-1">
                <Sparkles className="w-7 h-7 text-sky-200" />
                <span className="text-[10px] font-semibold tracking-wider text-zinc-200">
                  AMA_G AI
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* G. Global Search Bar */}
        <div className="border-t border-zinc-800/80 bg-black/55 px-6 sm:px-9 py-4 space-y-3">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-sky-300 absolute left-3.5 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved lesson plans, tests, memorandums, worksheets, marks sheets, or features..."
              className="w-full rounded-xl border border-zinc-700/90 bg-zinc-950/90 pl-10 pr-10 py-2.5 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-400/60"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {searchResults && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/95 p-4 space-y-3 animate-view-enter">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>
                  {searchResults.total}{' '}
                  {searchResults.total === 1 ? 'result' : 'results'} for &ldquo;
                  {searchQuery.trim()}&rdquo;
                </span>
              </div>

              {searchResults.total === 0 ? (
                <p className="text-xs text-zinc-400">
                  No matching documents or tools found. Try searching for &ldquo;test&rdquo;, &ldquo;lesson&rdquo;, &ldquo;marks&rdquo;, or a document title.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {searchResults.features.map((feat) => {
                    const Icon = feat.icon;
                    return (
                      <button
                        key={`sf-${feat.id}`}
                        type="button"
                        onClick={() =>
                          onChooseSection(feat.tab, {
                            testFocus: feat.testFocus,
                            assistantFocus: feat.assistantFocus,
                          })
                        }
                        className="text-left rounded-xl border border-zinc-800 bg-black/60 hover:border-sky-400/40 px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 text-sky-300 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">{feat.title}</p>
                            <p className="text-[11px] text-zinc-400 truncate">Feature · {feat.subtitle}</p>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      </button>
                    );
                  })}

                  {searchResults.pages.map((pg) => (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => onChooseSection(pg.tab)}
                      className="text-left rounded-xl border border-zinc-800 bg-black/60 hover:border-sky-400/40 px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{pg.title}</p>
                        <p className="text-[11px] text-zinc-400 truncate">{pg.subtitle}</p>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    </button>
                  ))}

                  {searchResults.docs.map((d) => (
                    <button
                      key={`sd-${d.key}`}
                      type="button"
                      onClick={() => handleOpenUnifiedDoc(d)}
                      className="text-left rounded-xl border border-zinc-800 bg-black/60 hover:border-sky-400/40 px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{d.title}</p>
                        <p className="text-[11px] text-zinc-400 truncate">
                          {d.categoryLabel} · {d.subtitle}
                        </p>
                      </div>
                      <FolderOpen className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                    </button>
                  ))}

                  {searchResults.classes.map((cls) => (
                    <button
                      key={`sc-${cls.id}`}
                      type="button"
                      onClick={() => onChooseSection('dashboard')}
                      className="text-left rounded-xl border border-zinc-800 bg-black/60 hover:border-sky-400/40 px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{cls.name}</p>
                        <p className="text-[11px] text-zinc-400 truncate">
                          Classroom · {cls.subject} ({cls.gradeLevel})
                        </p>
                      </div>
                      <LayoutDashboard className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* First-Page Intro Videos Strip: Bubble Tutorial + Early Access Review Message */}
      {onOpenIntroVideo && (
        <section className="grid md:grid-cols-2 gap-4 animate-view-enter">
          <button
            type="button"
            onClick={() => onOpenIntroVideo('tutorial')}
            className="glass-obsidian glass-interactive-blue text-left rounded-2xl p-4 sm:p-5 flex items-center gap-4 border border-sky-400/25 hover:border-sky-400/50 transition cursor-pointer group"
          >
            <div className="relative w-28 sm:w-32 aspect-video rounded-xl overflow-hidden border border-zinc-700/80 bg-black shrink-0">
              <img
                src="/ama_g_ai_bubble_poster.jpg"
                alt="Bubble Guideline Tutorial preview"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <span className="absolute inset-0 bg-black/35 flex items-center justify-center">
                <span className="w-8 h-8 rounded-full bg-sky-500/90 flex items-center justify-center shadow-lg">
                  <Play className="w-3.5 h-3.5 fill-white text-white ml-0.5" />
                </span>
              </span>
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-sky-300">
                <span>1 · Bubble Tutorial</span>
                <span className="font-mono-tabular text-zinc-400">0:58</span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white leading-snug">
                Watch Quick Guideline Bubble Tour
              </h3>
              <p className="text-xs text-zinc-400 leading-snug line-clamp-2">
                See what Marks Scanner, Test Generator, Excel Gradebook, Lessons, and AI Chat do.
              </p>
            </div>
          </button>

          <div className="glass-obsidian rounded-2xl p-4 sm:p-5 flex items-center gap-4 border border-amber-400/30 bg-gradient-to-br from-amber-950/20 via-zinc-950/90 to-black">
            <button
              type="button"
              onClick={() => onOpenIntroVideo('early_access')}
              className="relative w-28 sm:w-32 aspect-video rounded-xl overflow-hidden border border-amber-400/40 bg-black shrink-0 cursor-pointer group"
              aria-label="Play Early Access Review Video"
            >
              <img
                src="/ama_g_ai_early_access_poster.jpg"
                alt="Early Access Review Message preview"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <span className="absolute inset-0 bg-black/35 flex items-center justify-center">
                <span className="w-8 h-8 rounded-full bg-amber-500/90 flex items-center justify-center shadow-lg">
                  <Play className="w-3.5 h-3.5 fill-zinc-950 text-zinc-950 ml-0.5" />
                </span>
              </span>
            </button>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-200">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>2 · Early Access Message</span>
                <span className="font-mono-tabular text-zinc-400">0:42</span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white leading-snug">
                For HODs, Principals &amp; Teachers
              </h3>
              <p className="text-xs text-zinc-400 leading-snug line-clamp-2">
                Not officially finished yet—some features may have bugs. Review &amp; share what you need.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => onOpenIntroVideo('early_access')}
                  className="text-[11px] font-semibold text-amber-200 hover:text-amber-100 underline underline-offset-2 cursor-pointer"
                >
                  Play Message
                </button>
                <span className="text-zinc-600" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onChooseSection('roadmap')}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 cursor-pointer"
                >
                  <MessageSquarePlus className="w-3 h-3" />
                  Give Feedback
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Hub Feedback Toast */}
      {hubFeedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium animate-view-enter ${
            hubFeedback.type === 'success'
              ? 'border-emerald-500/35 bg-emerald-950/40 text-emerald-200'
              : 'border-red-500/35 bg-red-950/40 text-red-200'
          }`}
        >
          {hubFeedback.text}
        </div>
      )}

      {/* E. Hub Customization Panel */}
      {customizingHub && (
        <section className="glass-obsidian glass-blue-glow rounded-2xl p-6 space-y-4 animate-view-enter">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Customize Workspace Hub</h2>
              <p className="text-xs text-zinc-400">
                Reorder or hide supported Hub sections to match your teaching workflow.
              </p>
            </div>
            <button
              type="button"
              onClick={resetHubLayout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            {hubPrefs.widgetOrder.map((wId, idx) => {
              const hidden = hubPrefs.hiddenWidgets.includes(wId);
              return (
                <div
                  key={`cust-${wId}`}
                  className="rounded-xl border border-zinc-800 bg-black/50 px-4 py-2.5 flex items-center justify-between gap-3"
                >
                  <span className={`text-xs font-medium ${hidden ? 'text-zinc-500 line-through' : 'text-zinc-200'}`}>
                    {WIDGET_LABELS[wId]}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveWidget(wId, 'up')}
                      title="Move section up"
                      className="w-8 h-8 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === hubPrefs.widgetOrder.length - 1}
                      onClick={() => moveWidget(wId, 'down')}
                      title="Move section down"
                      className="w-8 h-8 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWidgetVisibility(wId)}
                      title={hidden ? 'Show section' : 'Hide section'}
                      className="w-8 h-8 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-sky-300" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Ordered Customizable Workspace Widgets */}
      {hubPrefs.widgetOrder.map((widgetId) => renderWidget(widgetId))}
    </div>
  );
};
