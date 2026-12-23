import React, {useCallback, useEffect, useState} from 'react';
import {onAuthStateChanged, signInWithPopup, signOut, type User} from 'firebase/auth';
import {
  Bot,
  Compass,
  FileSpreadsheet,
  FileText,
  Info,
  LayoutDashboard,
  LogOut,
  Rocket,
  ScanLine,
  Settings,
  Share2,
  Sparkles,
} from 'lucide-react';
import {auth, googleProvider} from './lib/firebase';
import {
  createClassroomRecord,
  createLearnerRecord,
  deleteAINoteRecord,
  deleteAssessmentRecord,
  ensureTeacherProfile,
  flushOfflineQueue,
  loadTeacherWorkspace,
  renameAINoteRecord,
  renameAssessmentRecord,
  saveAINoteRecord,
  saveAssessmentRecord,
  saveTeacherOnboardingSurvey,
} from './lib/workspaceService';
import {clearPrivateOfflineData, getOfflineQueue, saveWorkspaceSnapshot} from './lib/offlineQueue';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {OfflineBanner} from './components/OfflineBanner';
import {TeacherDashboard} from './components/TeacherDashboard';
import {MarksScanner} from './components/MarksScanner';
import {ExcelGenerator} from './components/ExcelGenerator';
import {TestGenerator} from './components/TestGenerator';
import {AIAssistant} from './components/AIAssistant';
import {CompanionAssistant} from './components/CompanionAssistant';
import {EarlyAccessRoadmapView} from './components/EarlyAccessRoadmapView';
import {GuidedTourOverlay} from './components/GuidedTourOverlay';
import {getTourById, type TourDefinition} from './lib/appTours';
import {ShareProjectModal} from './components/ShareProjectModal';
import {WorkspaceLauncher} from './components/WorkspaceLauncher';
import {ThemeToggleButton} from './context/ThemeContext';
import {WelcomeOverlay} from './components/WelcomeOverlay';
import {NarratorCaptionPanel, NarratorSpeakerButton} from './components/NarratorBar';
import {ReferralSurveyModal} from './components/ReferralSurveyModal';
import {AboutCreatorView} from './components/AboutCreatorView';
import {SettingsView} from './components/SettingsView';
import {FloatingAssistant} from './components/FloatingAssistant';
import type {
  AINote,
  AppTab,
  Assessment,
  AssistantFocusMode,
  Classroom,
  Learner,
  MarkEntry,
  TestFocusMode,
  TourStep,
} from './types/ama';

const NAV_ITEMS: {id: AppTab; label: string; shortLabel: string; icon: React.ComponentType<{className?: string}>}[] = [
  {id: 'launcher', label: 'Workspace Hub', shortLabel: 'Hub', icon: Compass},
  {id: 'companion', label: 'AMA_G AI Assistant', shortLabel: 'Assistant', icon: Bot},
  {id: 'dashboard', label: 'Teacher Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard},
  {id: 'scanner', label: 'Marks Scanner', shortLabel: 'Scanner', icon: ScanLine},
  {id: 'excel', label: 'Excel Generator', shortLabel: 'Excel', icon: FileSpreadsheet},
  {id: 'tests', label: 'Test Generator', shortLabel: 'Tests', icon: FileText},
  {id: 'assistant', label: 'AI Tools & Lessons', shortLabel: 'AI Tools', icon: Sparkles},
  {id: 'roadmap', label: 'Upcoming Features', shortLabel: 'Upcoming', icon: Rocket},
  {id: 'about', label: 'About the Creator', shortLabel: 'About', icon: Info},
  {id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings},
];

function getInitialTab(): AppTab {
  if (typeof window === 'undefined') return 'launcher';
  const tab = new URLSearchParams(window.location.search).get('tab');
  if (
    tab === 'launcher' ||
    tab === 'companion' ||
    tab === 'dashboard' ||
    tab === 'scanner' ||
    tab === 'excel' ||
    tab === 'tests' ||
    tab === 'assistant' ||
    tab === 'roadmap' ||
    tab === 'about' ||
    tab === 'settings'
  ) {
    return tab;
  }
  return 'launcher';
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');
  const [activeTab, setActiveTab] = useState<AppTab>(getInitialTab);
  const [pendingTabAfterAuth, setPendingTabAfterAuth] = useState<AppTab | null>(null);
  const [isSharedVisit, setIsSharedVisit] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('intro') === '1' || params.get('shared') === '1';
  });
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [welcomeInitialVideo, setWelcomeInitialVideo] = useState<'tutorial' | 'early_access'>('tutorial');
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (
      params.get('intro') === '1' ||
      params.get('welcome') === '1' ||
      params.get('tab') === 'intro'
    ) {
      return true;
    }
    return !window.localStorage.getItem('amag_welcome_seen_v1');
  });
  const openIntroVideo = (which: 'tutorial' | 'early_access') => {
    setWelcomeInitialVideo(which);
    setShowWelcome(true);
  };
  const [showReferralSurvey, setShowReferralSurvey] = useState(false);
  const [hasAnsweredSurvey, setHasAnsweredSurvey] = useState(false);

  const [classes, setClasses] = useState<Classroom[]>([]);
  const [learners, setLearners] = useState<Learner[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [aiNotes, setAINotes] = useState<AINote[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  const [activeAssessmentForExcel, setActiveAssessmentForExcel] = useState<Assessment | null>(null);
  const [activeAssessmentForTest, setActiveAssessmentForTest] = useState<Assessment | null>(null);
  const [activeNoteForAssistant, setActiveNoteForAssistant] = useState<AINote | null>(null);
  const [testFocusMode, setTestFocusMode] = useState<TestFocusMode>('test');
  const [assistantFocusMode, setAssistantFocusMode] = useState<AssistantFocusMode | null>(null);
  const [scannedEntriesForExcel, setScannedEntriesForExcel] = useState<MarkEntry[] | null>(null);
  const [scannedTitleForExcel, setScannedTitleForExcel] = useState('');

  const [coachEnabled, setCoachEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem('amag_coach_enabled_v1') !== '0';
  });
  const [tourOpen, setTourOpen] = useState(false);
  const [tourSteps, setTourSteps] = useState<TourStep[]>([]);
  const [tourIndex, setTourIndex] = useState(0);

  const handleToggleCoachEnabled = (enabled: boolean) => {
    setCoachEnabled(enabled);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('amag_coach_enabled_v1', enabled ? '1' : '0');
    }
  };

  const handleStartTour = (tourId: TourDefinition['id']) => {
    const def = getTourById(tourId);
    const steps = user
      ? def.steps
      : [
          {
            id: 'guest-hub',
            tab: 'launcher' as AppTab,
            targetSelector: '[data-tour="hub-quick-actions"]',
            title: 'Explore AMA_G AI Workspace Hub',
            instruction:
              'Browse any tool card below to preview AMA_G AI. Sign in with your Google educator account anytime to unlock the Marks Scanner, AI Test Generator, Lesson Plan Scanner, and Cloud Sync.',
          },
        ];
    setTourSteps(steps);
    setTourIndex(0);
    setTourOpen(true);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (user && pendingTabAfterAuth) {
      setActiveTab(pendingTabAfterAuth);
      setPendingTabAfterAuth(null);
    }
  }, [user, pendingTabAfterAuth]);

  const refreshWorkspace = useCallback(async (uid: string) => {
    setLoadingWorkspace(true);
    try {
      const data = await loadTeacherWorkspace(uid);
      setClasses(data.classes);
      setLearners(data.learners);
      setAssessments(data.assessments);
      setAINotes(data.aiNotes);
      setSelectedClassId((prev) =>
        prev && data.classes.some((c) => c.id === prev) ? prev : data.classes[0]?.id || ''
      );
      const q = await getOfflineQueue(uid);
      setPendingCount(q.length);
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    (async () => {
      try {
        const localSurveyDone =
          typeof window !== 'undefined' &&
          Boolean(window.localStorage.getItem(`amag_survey_done_${user.uid}`));
        let answered = localSurveyDone;

        if (isOnline) {
          const profile = await ensureTeacherProfile(user);
          if (
            profile.onboardingSurveyStatus === 'submitted' ||
            profile.onboardingSurveyStatus === 'skipped'
          ) {
            answered = true;
            if (typeof window !== 'undefined') {
              window.localStorage.setItem(`amag_survey_done_${user.uid}`, '1');
            }
          }
        }
        if (active) {
          setHasAnsweredSurvey(answered);
          if (!answered && !showWelcome) {
            setShowReferralSurvey(true);
          }
          await refreshWorkspace(user.uid);
        }
      } catch (err) {
        console.error('Workspace bootstrap error:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [authReady, user, isOnline, showWelcome, refreshWorkspace]);

  const handleSyncNow = useCallback(async () => {
    if (!user || !isOnline) return;
    setIsSyncing(true);
    try {
      const result = await flushOfflineQueue(user.uid);
      setPendingCount(result.remaining);
      if (result.synced > 0) {
        await refreshWorkspace(user.uid);
      }
    } catch (err) {
      console.error('Offline sync error:', err);
    } finally {
      setIsSyncing(false);
    }
  }, [user, isOnline, refreshWorkspace]);

  useEffect(() => {
    if (isOnline && user && pendingCount > 0) {
      void handleSyncNow();
    }
  }, [isOnline, user, pendingCount, handleSyncNow]);

  const updateLocalSnapshot = useCallback(
    async (next: {
      classes?: Classroom[];
      learners?: Learner[];
      assessments?: Assessment[];
      aiNotes?: AINote[];
    }) => {
      if (!user) return;
      await saveWorkspaceSnapshot(user.uid, {
        classes: next.classes ?? classes,
        learners: next.learners ?? learners,
        assessments: next.assessments ?? assessments,
        aiNotes: next.aiNotes ?? aiNotes,
        savedAtIso: new Date().toISOString(),
      });
      const q = await getOfflineQueue(user.uid);
      setPendingCount(q.length);
    },
    [user, classes, learners, assessments, aiNotes]
  );

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to sign in with Google right now.'
      );
    }
  };

  const handleSignOut = async () => {
    if (user) {
      await clearPrivateOfflineData(user.uid);
    }
    await signOut(auth);
    setClasses([]);
    setLearners([]);
    setAssessments([]);
    setAINotes([]);
    setPendingCount(0);
    setPendingTabAfterAuth(null);
    setShowReferralSurvey(false);
    setHasAnsweredSurvey(false);
    setActiveTab('launcher');
  };

  const markWelcomeSeen = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('amag_welcome_seen_v1', '1');
      const params = new URLSearchParams(window.location.search);
      if (params.has('intro') || params.has('welcome') || params.get('tab') === 'intro') {
        params.delete('intro');
        params.delete('welcome');
        if (params.get('tab') === 'intro') params.delete('tab');
        const nextQs = params.toString();
        const nextUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}`;
        window.history.replaceState({}, '', nextUrl);
      }
    }
    setShowWelcome(false);
  };

  const handleWelcomeStartJourney = () => {
    markWelcomeSeen();
    if (!user) {
      void handleSignIn();
    } else if (!hasAnsweredSurvey) {
      setShowReferralSurvey(true);
    }
  };

  const handleSurveySubmit = async (data: {
    source: string;
    otherSource?: string;
    opinion?: string;
  }) => {
    if (!user) return;
    await saveTeacherOnboardingSurvey(user.uid, {
      status: 'submitted',
      source: data.source,
      otherSource: data.otherSource,
      opinion: data.opinion,
    });
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(`amag_survey_done_${user.uid}`, '1');
    }
    setHasAnsweredSurvey(true);
    setShowReferralSurvey(false);
  };

  const handleSurveySkip = async () => {
    if (user) {
      if (isOnline) {
        try {
          await saveTeacherOnboardingSurvey(user.uid, {status: 'skipped'});
        } catch (err) {
          console.warn('Could not record skipped status online:', err);
        }
      }
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(`amag_survey_done_${user.uid}`, '1');
      }
    }
    setHasAnsweredSurvey(true);
    setShowReferralSurvey(false);
  };

  const getIdToken = async (): Promise<string> => {
    if (!auth.currentUser) {
      throw new Error('Please sign in to access AI tools.');
    }
    return auth.currentUser.getIdToken();
  };

  const handleCreateClass = async (data: {
    name: string;
    subject: string;
    gradeLevel: string;
    academicTerm: string;
  }) => {
    if (!user) return;
    const created = await createClassroomRecord(user.uid, data, isOnline);
    const nextClasses = [created, ...classes];
    setClasses(nextClasses);
    setSelectedClassId(created.id);
    await updateLocalSnapshot({classes: nextClasses});
  };

  const handleCreateLearner = async (data: {
    classId: string;
    studentCode: string;
    fullName: string;
    notes: string;
  }) => {
    if (!user) return;
    const created = await createLearnerRecord(user.uid, data, isOnline);
    const nextLearners = [created, ...learners];
    setLearners(nextLearners);
    await updateLocalSnapshot({learners: nextLearners});
  };

  const handleSaveAssessment = async (
    data: Omit<Assessment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & {id?: string}
  ) => {
    if (!user) return;
    const saved = await saveAssessmentRecord(user.uid, data, isOnline);
    const exists = assessments.some((a) => a.id === saved.id);
    const nextAssessments = exists
      ? assessments.map((a) => (a.id === saved.id ? saved : a))
      : [saved, ...assessments];
    setAssessments(nextAssessments);
    await updateLocalSnapshot({assessments: nextAssessments});
  };

  const handleRenameAssessment = async (assessment: Assessment, newTitle: string) => {
    if (!user) return;
    const updated = await renameAssessmentRecord(user.uid, assessment, newTitle, isOnline);
    const nextAssessments = assessments.map((a) => (a.id === updated.id ? updated : a));
    setAssessments(nextAssessments);
    await updateLocalSnapshot({assessments: nextAssessments});
  };

  const handleDeleteAssessment = async (id: string) => {
    if (!user) return;
    await deleteAssessmentRecord(user.uid, id, isOnline);
    const nextAssessments = assessments.filter((a) => a.id !== id);
    setAssessments(nextAssessments);
    await updateLocalSnapshot({assessments: nextAssessments});
  };

  const handleSaveNote = async (data: {
    id?: string;
    title: string;
    category: AINote['category'];
    content: string;
  }) => {
    if (!user) return;
    const saved = await saveAINoteRecord(user.uid, data, isOnline);
    const exists = aiNotes.some((n) => n.id === saved.id);
    const nextNotes = exists
      ? aiNotes.map((n) => (n.id === saved.id ? saved : n))
      : [saved, ...aiNotes];
    setAINotes(nextNotes);
    await updateLocalSnapshot({aiNotes: nextNotes});
  };

  const handleRenameNote = async (note: AINote, newTitle: string) => {
    if (!user) return;
    const updated = await renameAINoteRecord(user.uid, note, newTitle, isOnline);
    const nextNotes = aiNotes.map((n) => (n.id === updated.id ? updated : n));
    setAINotes(nextNotes);
    await updateLocalSnapshot({aiNotes: nextNotes});
  };

  const handleDeleteNote = async (id: string) => {
    if (!user) return;
    await deleteAINoteRecord(user.uid, id, isOnline);
    const nextNotes = aiNotes.filter((n) => n.id !== id);
    setAINotes(nextNotes);
    await updateLocalSnapshot({aiNotes: nextNotes});
  };

  const handleNavigateTab = (
    tab: AppTab,
    optionsOrAssessment?:
      | Assessment
      | {
          assessment?: Assessment;
          note?: AINote;
          testFocus?: TestFocusMode;
          assistantFocus?: AssistantFocusMode;
        }
  ) => {
    const isDirectAssessment =
      optionsOrAssessment && 'type' in optionsOrAssessment && 'classId' in optionsOrAssessment;
    const opts = isDirectAssessment
      ? {assessment: optionsOrAssessment as Assessment}
      : ((optionsOrAssessment || {}) as {
          assessment?: Assessment;
          note?: AINote;
          testFocus?: TestFocusMode;
          assistantFocus?: AssistantFocusMode;
        });

    if (tab === 'excel' && opts.assessment) {
      setActiveAssessmentForExcel(opts.assessment);
      setScannedEntriesForExcel(null);
    } else if (tab === 'tests') {
      if (opts.assessment) {
        setActiveAssessmentForTest(opts.assessment);
      }
      if (opts.testFocus) {
        setTestFocusMode(opts.testFocus);
      }
    } else if (tab === 'assistant') {
      if (opts.note) {
        setActiveNoteForAssistant(opts.note);
      }
      if (opts.assistantFocus) {
        setAssistantFocusMode({...opts.assistantFocus});
      }
    }
    setActiveTab(tab);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#050507] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <img src="/pwa-192x192.png" alt="AMA_G AI" className="w-16 h-16 rounded-2xl" />
          <p className="text-sm text-zinc-400">Loading AMA_G AI...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    const showAboutPage = activeTab === 'about';
    const showSettingsPage = activeTab === 'settings';
    const showRoadmapPage = activeTab === 'roadmap';
    return (
      <div className="min-h-screen bg-[#050507] text-zinc-100 flex flex-col relative isolate">
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="animate-ambient-float absolute -top-40 left-1/4 w-[520px] h-[520px] rounded-full bg-zinc-200/[0.05] blur-3xl" />
          <div className="animate-ambient-float absolute -bottom-48 right-1/5 w-[460px] h-[460px] rounded-full bg-zinc-400/[0.04] blur-3xl" />
        </div>
        <header className="sticky top-0 z-30 glass-silver-bar border-b px-4 sm:px-6 h-16 flex items-center justify-between gap-4 pt-safe">
          <button
            onClick={() => setActiveTab('launcher')}
            className="flex items-center gap-3 cursor-pointer whitespace-nowrap shrink-0"
          >
            <img src="/pwa-192x192.png" alt="AMA_G AI" className="w-9 h-9 rounded-xl border border-zinc-700" />
            <span className="font-display text-lg font-bold tracking-tight text-white">
              AMA_G AI
            </span>
            <span className="hidden sm:inline-block rounded-md border border-sky-400/35 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
              Early Access
            </span>
          </button>

          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-zinc-400">
            <button
              onClick={() => setActiveTab('launcher')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'launcher' ? 'text-white border-b border-zinc-200' : 'hover:text-zinc-200'
              }`}
            >
              Hub
            </button>
            <button
              onClick={() => setActiveTab('roadmap')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'roadmap' ? 'text-white border-b border-zinc-200' : 'hover:text-zinc-200'
              }`}
            >
              Upcoming Features
            </button>
            <button
              onClick={() => setActiveTab('about')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'about' ? 'text-white border-b border-zinc-200' : 'hover:text-zinc-200'
              }`}
            >
              About
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'settings' ? 'text-white border-b border-zinc-200' : 'hover:text-zinc-200'
              }`}
            >
              Settings
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggleButton />
            <NarratorSpeakerButton />
            <button
              onClick={() => setIsShareModalOpen(true)}
              aria-label="Share AMA_G AI link"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900/80 px-3 py-2 text-xs sm:text-sm font-medium text-zinc-200 hover:bg-zinc-800 transition whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Share</span>
            </button>
            <button
              onClick={handleSignIn}
              className="silver-cta inline-flex items-center justify-center rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </header>

        <OfflineBanner
          isOnline={isOnline}
          pendingCount={pendingCount}
          isSyncing={isSyncing}
          onSyncNow={handleSyncNow}
        />

        {showRoadmapPage ? (
          <main className="flex-1 max-w-[1280px] w-full mx-auto p-4 sm:p-8">
            <div key="guest-roadmap" className="animate-view-enter">
              <EarlyAccessRoadmapView
                userId={null}
                isSignedIn={false}
                onSignIn={handleSignIn}
                onNavigateTab={(tab) => {
                  if (tab === 'about' || tab === 'settings' || tab === 'launcher' || tab === 'roadmap') {
                    setActiveTab(tab);
                  } else {
                    setPendingTabAfterAuth(tab);
                    void handleSignIn();
                  }
                }}
              />
            </div>
          </main>
        ) : showAboutPage ? (
          <main className="flex-1 max-w-[1280px] w-full mx-auto p-4 sm:p-8">
            <div key="guest-about" className="animate-view-enter">
              <AboutCreatorView />
            </div>
          </main>
        ) : showSettingsPage ? (
          <main className="flex-1 max-w-[1280px] w-full mx-auto p-4 sm:p-8">
            <div key="guest-settings" className="animate-view-enter">
              <SettingsView
                isSignedIn={false}
                hasAnsweredSurvey={false}
                coachEnabled={coachEnabled}
                onToggleCoachEnabled={handleToggleCoachEnabled}
                onReplayWelcome={() => openIntroVideo('tutorial')}
                onOpenAboutCreator={() => setActiveTab('about')}
                onOpenRoadmap={() => setActiveTab('roadmap')}
              />
            </div>
          </main>
        ) : (
          <main className="flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
            {authError && (
              <div className="rounded-xl border border-red-400/30 bg-red-950/30 px-4 py-3 text-xs sm:text-sm text-red-200">
                {authError}
              </div>
            )}
            <div key="guest-launcher" className="animate-view-enter">
              <WorkspaceLauncher
                userId={null}
                isSignedIn={false}
                isOnline={isOnline}
                isSharedVisit={isSharedVisit}
                classes={[]}
                learners={[]}
                assessments={[]}
                aiNotes={[]}
                coachEnabled={coachEnabled}
                onStartTour={handleStartTour}
                onOpenIntroVideo={openIntroVideo}
                onChooseSection={(tab, opts) => {
                  if (tab === 'about' || tab === 'settings' || tab === 'launcher' || tab === 'roadmap') {
                    setActiveTab(tab);
                  } else {
                    if (opts?.testFocus) setTestFocusMode(opts.testFocus);
                    if (opts?.assistantFocus) setAssistantFocusMode(opts.assistantFocus);
                    setPendingTabAfterAuth(tab);
                    void handleSignIn();
                  }
                }}
                onSignIn={handleSignIn}
                onOpenShareModal={() => setIsShareModalOpen(true)}
                onDismissSharedBanner={() => setIsSharedVisit(false)}
              />
            </div>
          </main>
        )}

        <footer className="border-t border-zinc-800/80 bg-black/60 px-6 py-6">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-400">
            <p className="text-zinc-300 font-medium text-center sm:text-left">
              Created with passion by Lucas Amagola | K.S.S. | Namibia.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('roadmap')}
                className="text-sky-300 hover:text-sky-200 transition cursor-pointer"
              >
                Upcoming Features &amp; Suggestions
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('about')}
                className="hover:text-white transition cursor-pointer"
              >
                About the Creator
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="hover:text-white transition cursor-pointer"
              >
                Settings
              </button>
            </div>
          </div>
        </footer>

        <FloatingAssistant
          isSignedIn={false}
          isOnline={isOnline}
          getIdToken={getIdToken}
          onNavigate={(tab, opts) => handleNavigateTab(tab, opts)}
          onStartTour={handleStartTour}
          onSignIn={handleSignIn}
        />

        <GuidedTourOverlay
          steps={tourSteps}
          currentIndex={tourIndex}
          isOpen={tourOpen}
          onStepChange={setTourIndex}
          onNavigateTab={(tab, opts) => handleNavigateTab(tab, opts)}
          onClose={() => setTourOpen(false)}
        />

        <NarratorCaptionPanel activeTab={activeTab} />

        <WelcomeOverlay
          isOpen={showWelcome}
          initialVideo={welcomeInitialVideo}
          onStartJourney={handleWelcomeStartJourney}
          onExploreApp={markWelcomeSeen}
          onOpenRoadmap={() => {
            markWelcomeSeen();
            setActiveTab('roadmap');
          }}
        />

        <ShareProjectModal
          isOpen={isShareModalOpen}
          initialTab={activeTab}
          onClose={() => setIsShareModalOpen(false)}
          onPreviewSharedExperience={(targetTab) => {
            setIsSharedVisit(true);
            setActiveTab(targetTab);
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 flex flex-col relative isolate">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="animate-ambient-float absolute -top-48 right-1/4 w-[540px] h-[540px] rounded-full bg-zinc-200/[0.04] blur-3xl" />
      </div>
      {/* Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 glass-silver-bar border-b pt-safe">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line brand mark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setActiveTab('launcher')}
              className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 cursor-pointer"
            >
              <img
                src="/pwa-192x192.png"
                alt="AMA_G AI"
                className="w-8 h-8 rounded-lg border border-zinc-700"
              />
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
                AMA_G AI
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('roadmap')}
              title="AMA_G AI Upcoming Features & Suggestions"
              className="hidden sm:inline-flex items-center rounded-md border border-sky-400/35 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/20 transition cursor-pointer"
            >
              Upcoming Features
            </button>
          </div>

          {/* Zone 2: Concise single-line desktop view links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-zinc-400">
            {NAV_ITEMS.slice(0, 5).map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? 'text-white border-b border-zinc-200'
                    : 'hover:text-zinc-200'
                }`}
              >
                {item.shortLabel}
              </button>
            ))}
          </nav>

          {/* Zone 3: Theme + Narrator + Share + Sign out */}
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggleButton />
            <NarratorSpeakerButton />
            <button
              onClick={() => setIsShareModalOpen(true)}
              aria-label="Share AMA_G AI link"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-xs font-medium text-zinc-200 hover:text-white hover:bg-zinc-800 transition whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share</span>
            </button>
            <button
              onClick={handleSignOut}
              title={`Sign out (${user.email})`}
              aria-label="Sign out"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-800 transition whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <OfflineBanner
        isOnline={isOnline}
        pendingCount={pendingCount}
        isSyncing={isSyncing}
        onSyncNow={handleSyncNow}
      />

      {/* Workspace Body */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex w-60 shrink-0 flex-col justify-between border-r border-zinc-800/80 p-4 space-y-6">
          <div className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition min-h-[44px] cursor-pointer ${
                    active
                      ? 'bg-zinc-100 text-zinc-950 font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/80 p-3.5 space-y-1">
            <p className="text-xs font-medium text-white truncate">
              {user.displayName || 'Educator'}
            </p>
            <p className="text-[11px] text-zinc-400 truncate">{user.email}</p>
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-24 md:pb-10">
          <div key={activeTab} className="animate-view-enter">
            {activeTab === 'launcher' && (
              <WorkspaceLauncher
                userId={user.uid}
                teacherName={user.displayName}
                isSignedIn={true}
                isOnline={isOnline}
                isSharedVisit={isSharedVisit}
                isLoadingWorkspace={loadingWorkspace}
                classes={classes}
                learners={learners}
                assessments={assessments}
                aiNotes={aiNotes}
                onChooseSection={handleNavigateTab}
                onRenameAssessment={handleRenameAssessment}
                onDeleteAssessment={handleDeleteAssessment}
                onRenameNote={handleRenameNote}
                onDeleteNote={handleDeleteNote}
                coachEnabled={coachEnabled}
                onStartTour={handleStartTour}
                onOpenIntroVideo={openIntroVideo}
                onSignIn={handleSignIn}
                onOpenShareModal={() => setIsShareModalOpen(true)}
                onDismissSharedBanner={() => setIsSharedVisit(false)}
              />
            )}

            {activeTab === 'companion' && (
              <CompanionAssistant
                userId={user.uid}
                teacherName={user.displayName}
                classes={classes}
                learners={learners}
                assessments={assessments}
                aiNotes={aiNotes}
                selectedClassId={selectedClassId}
                isOnline={isOnline}
                coachEnabled={coachEnabled}
                onToggleCoachEnabled={handleToggleCoachEnabled}
                getIdToken={getIdToken}
                onNavigateTab={(tab, opts) => handleNavigateTab(tab, opts)}
                onStartTour={handleStartTour}
              />
            )}

            {activeTab === 'dashboard' && (
              <TeacherDashboard
                classes={classes}
                learners={learners}
                assessments={assessments}
                aiNotes={aiNotes}
                selectedClassId={selectedClassId}
                onSelectClass={setSelectedClassId}
                onCreateClass={handleCreateClass}
                onCreateLearner={handleCreateLearner}
                onDeleteAssessment={handleDeleteAssessment}
                onNavigateTab={handleNavigateTab}
                isLoading={loadingWorkspace}
              />
            )}

            {activeTab === 'scanner' && (
              <MarksScanner
                classes={classes}
                selectedClassId={selectedClassId}
                isOnline={isOnline}
                getIdToken={getIdToken}
                onSaveAssessment={handleSaveAssessment}
                onOpenInExcel={(entries, title) => {
                  setActiveAssessmentForExcel(null);
                  setScannedEntriesForExcel(entries);
                  setScannedTitleForExcel(title);
                  setActiveTab('excel');
                }}
              />
            )}

            {activeTab === 'excel' && (
              <ExcelGenerator
                classes={classes}
                learners={learners}
                selectedClassId={selectedClassId}
                initialAssessment={activeAssessmentForExcel}
                initialEntries={scannedEntriesForExcel}
                initialTitle={scannedTitleForExcel}
                isOnline={isOnline}
                onSaveAssessment={handleSaveAssessment}
              />
            )}

            {activeTab === 'tests' && (
              <TestGenerator
                classes={classes}
                selectedClassId={selectedClassId}
                initialAssessment={activeAssessmentForTest}
                focusMode={testFocusMode}
                isOnline={isOnline}
                getIdToken={getIdToken}
                onSaveAssessment={handleSaveAssessment}
              />
            )}

            {activeTab === 'assistant' && (
              <AIAssistant
                classes={classes}
                learners={learners}
                assessments={assessments}
                aiNotes={aiNotes}
                selectedClassId={selectedClassId}
                initialFocus={assistantFocusMode}
                initialNote={activeNoteForAssistant}
                isOnline={isOnline}
                getIdToken={getIdToken}
                onSaveNote={handleSaveNote}
              />
            )}

            {activeTab === 'roadmap' && (
              <EarlyAccessRoadmapView
                userId={user.uid}
                userEmail={user.email}
                isSignedIn={true}
                onSignIn={handleSignIn}
                onNavigateTab={(tab) => handleNavigateTab(tab)}
              />
            )}

            {activeTab === 'about' && <AboutCreatorView />}

            {activeTab === 'settings' && (
              <SettingsView
                isSignedIn={true}
                hasAnsweredSurvey={hasAnsweredSurvey}
                coachEnabled={coachEnabled}
                onToggleCoachEnabled={handleToggleCoachEnabled}
                onReplayWelcome={() => openIntroVideo('tutorial')}
                onOpenAboutCreator={() => setActiveTab('about')}
                onOpenRoadmap={() => setActiveTab('roadmap')}
                onOpenSurvey={() => setShowReferralSurvey(true)}
              />
            )}
          </div>
        </main>
      </div>

      {/* Global Website Footer */}
      <footer className="border-t border-zinc-800/80 bg-black/60 px-6 py-5 mb-16 md:mb-0">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-400">
          <p className="text-zinc-300 font-medium text-center sm:text-left">
            Created with passion by Lucas Amagola | K.S.S. | Namibia.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('roadmap')}
              className="text-sky-300 hover:text-sky-200 transition cursor-pointer"
            >
              Upcoming Features &amp; Suggestions
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('about')}
              className="hover:text-white transition cursor-pointer"
            >
              About the Creator
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="hover:text-white transition cursor-pointer"
            >
              Settings
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 glass-silver-bar border-t pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16">
          {(['launcher', 'companion', 'scanner', 'tests', 'roadmap'] as AppTab[]).map((tabId) => {
            const item = NAV_ITEMS.find((n) => n.id === tabId)!;
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight mt-1">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <FloatingAssistant
        isSignedIn={true}
        isOnline={isOnline}
        getIdToken={getIdToken}
        onNavigate={(tab, opts) => handleNavigateTab(tab, opts)}
        onStartTour={handleStartTour}
        onSignIn={handleSignIn}
      />

      <GuidedTourOverlay
        steps={tourSteps}
        currentIndex={tourIndex}
        isOpen={tourOpen}
        onStepChange={setTourIndex}
        onNavigateTab={(tab, opts) => handleNavigateTab(tab, opts)}
        onClose={() => setTourOpen(false)}
      />

      <NarratorCaptionPanel activeTab={activeTab} />

      <WelcomeOverlay
        isOpen={showWelcome}
        initialVideo={welcomeInitialVideo}
        onStartJourney={handleWelcomeStartJourney}
        onExploreApp={markWelcomeSeen}
        onOpenRoadmap={() => {
          markWelcomeSeen();
          setActiveTab('roadmap');
        }}
      />

      <ReferralSurveyModal
        isOpen={showReferralSurvey && !showWelcome}
        onSubmit={handleSurveySubmit}
        onSkip={handleSurveySkip}
      />

      <ShareProjectModal
        isOpen={isShareModalOpen}
        initialTab={activeTab}
        onClose={() => setIsShareModalOpen(false)}
        onPreviewSharedExperience={(targetTab) => {
          setIsSharedVisit(true);
          setActiveTab(targetTab);
        }}
      />
    </div>
  );
}
