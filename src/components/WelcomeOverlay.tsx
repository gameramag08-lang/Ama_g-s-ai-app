import React, {useEffect, useState} from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  ScanLine,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {useNarrator} from '../context/NarratorContext';

interface WelcomeOverlayProps {
  isOpen: boolean;
  onStartJourney: () => void;
  onExploreApp: () => void;
}

const CAPABILITIES = [
  'Helps teachers scan and capture learner marks.',
  'Creates tests and examinations.',
  'Generates memorandums and marking guidelines.',
  'Helps teachers prepare lesson plans.',
  'Saves time on administrative work.',
  'Helps teachers organize educational documents.',
  'Makes everyday teaching tasks easier.',
];

const INTRO_STAGES = [
  {
    id: 'scan',
    step: '01',
    title: 'Scan Paper Marks & Lesson Plans',
    detail:
      'Point your camera or upload a photo, PDF, or Word file—AMA_G AI reads marks and preserves original lesson plan tables.',
    metric: 'Camera · Photo · PDF · Word',
    icon: ScanLine,
  },
  {
    id: 'tests',
    step: '02',
    title: 'Generate Tests & Memorandums',
    detail:
      'Build curriculum-aligned tests with answer keys and marking rubrics ready for Student and Teacher Key PDF export.',
    metric: 'Student Paper + Marking Memo',
    icon: FileText,
  },
  {
    id: 'excel',
    step: '03',
    title: 'Dynamic Excel Gradebooks',
    detail:
      'Calculate percentages, pass rates, and cohort summaries automatically and download formatted .xlsx files anytime.',
    metric: 'Live Formulas · Offline Ready',
    icon: FileSpreadsheet,
  },
  {
    id: 'organize',
    step: '04',
    title: 'Organize Everything in One Place',
    detail:
      'Keep classrooms, learner rosters, saved tests, and lesson layouts synced securely across Windows, Android, iPhone, and iPad.',
    metric: 'Multi-Device Educator Studio',
    icon: FolderKanban,
  },
];

const WELCOME_NARRATION_TEXT =
  'Welcome to AMA_G AI, your intelligent teaching assistant. AMA_G AI helps teachers scan and capture learner marks, create tests and examinations, generate memorandums and marking guidelines, prepare lesson plans while preserving their layout, save time on administrative work, and organize educational documents across all devices. Press Start My Journey or Explore AMA_G AI whenever you are ready.';

export const WelcomeOverlay: React.FC<WelcomeOverlayProps> = ({
  isOpen,
  onStartJourney,
  onExploreApp,
}) => {
  const {speak} = useNarrator();
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setInterval(() => {
      setStageIndex((prev) => (prev + 1) % INTRO_STAGES.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const activeStage = INTRO_STAGES[stageIndex];
  const StageIcon = activeStage.icon;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050507]/95 backdrop-blur-xl overflow-y-auto flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-headline"
    >
      <div className="glass-obsidian animate-modal-enter rounded-3xl max-w-5xl w-full overflow-hidden border border-zinc-700/70 my-auto">
        <div className="grid lg:grid-cols-12 items-stretch">
          {/* Left Explanation Column */}
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-7">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="AMA_G AI"
                    className="w-10 h-10 rounded-xl border border-zinc-600/70"
                  />
                  <span className="text-xs font-semibold text-zinc-400">
                    AMA_G AI Educator Suite
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    speak(WELCOME_NARRATION_TEXT, 'Welcome to AMA_G AI', true, 'welcome')
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900/80 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition min-h-[38px] cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Listen to Intro
                </button>
              </div>

              <h1
                id="welcome-headline"
                className="text-2xl sm:text-4xl font-extrabold tracking-tight silver-text-gradient [text-wrap:balance]"
              >
                Welcome to AMA_G AI – Your Intelligent Teaching Assistant.
              </h1>

              <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-2.5 pt-1">
                {CAPABILITIES.map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-2 text-xs sm:text-sm text-zinc-300 leading-snug"
                  >
                    <CheckCircle2 className="w-4 h-4 text-zinc-200 shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Required Two Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-800/80">
              <button
                type="button"
                onClick={onStartJourney}
                className="silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold min-h-[48px] cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Start My Journey
              </button>
              <button
                type="button"
                onClick={onExploreApp}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-6 py-3.5 text-sm font-medium text-zinc-100 hover:bg-zinc-800 transition min-h-[48px] cursor-pointer"
              >
                Explore AMA_G AI
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Animated How-It-Works Showcase */}
          <div className="lg:col-span-5 bg-gradient-to-b from-zinc-900/90 to-black border-t lg:border-t-0 lg:border-l border-zinc-800/90 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-2">
              <p className="text-xs font-medium text-zinc-400">
                How AMA_G AI Works
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {INTRO_STAGES.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStageIndex(idx)}
                    aria-label={`View step ${st.step}: ${st.title}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === stageIndex
                        ? 'bg-zinc-100'
                        : 'bg-zinc-800 hover:bg-zinc-600'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Animated Preview Card */}
            <div
              key={activeStage.id}
              className="animate-view-enter relative overflow-hidden rounded-2xl border border-zinc-700/70 bg-black/70 p-6 space-y-5 min-h-[240px] flex flex-col justify-between"
            >
              <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-45">
                <div className="animate-scan-sweep w-full h-14 bg-gradient-to-b from-transparent via-white/20 to-transparent border-b border-zinc-200/60" />
              </div>

              <div className="relative flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-zinc-700/70 to-zinc-950 border border-zinc-600/60 flex items-center justify-center">
                  <StageIcon className="w-6 h-6 text-zinc-100" />
                </div>
                <span className="font-mono-tabular text-xs text-zinc-400">
                  Step {activeStage.step} / 04
                </span>
              </div>

              <div className="relative space-y-2">
                <h2 className="text-lg font-bold text-white">
                  {activeStage.title}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  {activeStage.detail}
                </p>
              </div>

              <div className="relative pt-3 border-t border-zinc-800/80 text-xs font-mono-tabular text-zinc-400">
                {activeStage.metric}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {INTRO_STAGES.map((st, idx) => (
                <button
                  key={`nav-${st.id}`}
                  type="button"
                  onClick={() => setStageIndex(idx)}
                  className={`text-left rounded-xl border px-3 py-2 text-xs transition cursor-pointer ${
                    idx === stageIndex
                      ? 'border-zinc-400 bg-zinc-800/80 text-white font-semibold'
                      : 'border-zinc-800/80 bg-black/40 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {st.step}. {st.title.split(' ')[0]} {st.title.split(' ')[1]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
