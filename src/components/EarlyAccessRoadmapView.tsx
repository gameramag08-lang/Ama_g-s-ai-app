import React, {useEffect, useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeInfo,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Film,
  Lightbulb,
  Lock,
  MessageSquareHeart,
  RotateCcw,
  Save,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import type {AppTab, PlannedPricingConfig} from '../types/ama';
import {
  loadMyFeatureSuggestions,
  submitEarlyAccessFeedback,
  submitFeatureSuggestion,
  type FeatureSuggestionRecord,
} from '../lib/workspaceService';
import {ExplainerVideoPlayer} from './ExplainerVideoPlayer';

interface EarlyAccessRoadmapViewProps {
  userId: string | null;
  userEmail?: string | null;
  isSignedIn: boolean;
  onSignIn: () => void;
  onNavigateTab: (tab: AppTab) => void;
}

export const EARLY_ACCESS_VERSION = 'v0.9.0-early-access';
const PRICING_STORAGE_KEY = 'amag_admin_pricing_v1';

const DEFAULT_PRICING_CONFIG: PlannedPricingConfig = {
  earlyAccessVersion: EARLY_ACCESS_VERSION,
  noticeHeadline: 'Free During Early Access · Affordable Educator Plans After Full Release',
  noticeBody:
    'AMA_G AI is currently in early access. After full release, AMA_G AI will operate as a paid educational platform with affordable plans designed for teachers and schools.',
  tiers: [
    {
      id: 'early-access',
      name: 'Early Access Educators',
      priceLabel: 'Free (Early Access)',
      billingNote: 'Active during current Early Access stage',
      summary:
        'Full access to Marks Scanner, Smart Mark Calculator, Test & Memorandum Generator, Lesson Plan Layout Scanner, and AI Companion during Early Access.',
    },
    {
      id: 'teacher-plan',
      name: 'Individual Teacher Plan (Planned)',
      priceLabel: 'Affordable Monthly / Term Plan (TBA)',
      billingNote: 'Planned after official release · No charges active now',
      summary:
        'Designed for everyday educators needing unlimited AI test prep, lesson template scanning, offline Excel sync, and companion coaching.',
    },
    {
      id: 'school-plan',
      name: 'School & Department Plan (Planned)',
      priceLabel: 'Custom School Licensing (TBA)',
      billingNote: 'Planned for schools & academic departments · No checkout active',
      summary:
        'Multi-teacher workspaces, coordinated curriculum templates, and upcoming teacher-controlled school communication workflows.',
    },
  ],
};

function loadPricingConfig(): PlannedPricingConfig {
  if (typeof window === 'undefined') return DEFAULT_PRICING_CONFIG;
  try {
    const raw = window.localStorage.getItem(PRICING_STORAGE_KEY);
    if (!raw) return DEFAULT_PRICING_CONFIG;
    const parsed = JSON.parse(raw) as Partial<PlannedPricingConfig>;
    if (!parsed.tiers || !Array.isArray(parsed.tiers) || parsed.tiers.length === 0) {
      return DEFAULT_PRICING_CONFIG;
    }
    return {
      earlyAccessVersion: parsed.earlyAccessVersion || EARLY_ACCESS_VERSION,
      noticeHeadline: parsed.noticeHeadline || DEFAULT_PRICING_CONFIG.noticeHeadline,
      noticeBody: parsed.noticeBody || DEFAULT_PRICING_CONFIG.noticeBody,
      tiers: parsed.tiers,
    };
  } catch {
    return DEFAULT_PRICING_CONFIG;
  }
}

type RoadmapStage = 'ALL' | 'AVAILABLE NOW' | 'IN DEVELOPMENT' | 'COMING SOON' | 'FUTURE VISION';

interface RoadmapItem {
  id: string;
  stage: Exclude<RoadmapStage, 'ALL'>;
  title: string;
  description: string;
  tab?: AppTab;
}

const ROADMAP_ITEMS: RoadmapItem[] = [
  {
    id: 'av-scanner',
    stage: 'AVAILABLE NOW',
    title: 'Optical Marks Scanner',
    description: 'Capture or upload mark sheets to extract learner scores and send straight to Excel.',
    tab: 'scanner',
  },
  {
    id: 'av-excel',
    stage: 'AVAILABLE NOW',
    title: 'Smart Mark Calculator & Dynamic Excel Export',
    description: 'Automatic percentages, class averages, pass rates, and offline .xlsx / PDF generation.',
    tab: 'excel',
  },
  {
    id: 'av-tests',
    stage: 'AVAILABLE NOW',
    title: 'AI Test, Memorandum & Worksheet Generator',
    description: 'Create tests, marking memorandums, and worksheets with separate Student & Teacher PDFs.',
    tab: 'tests',
  },
  {
    id: 'av-lesson',
    stage: 'AVAILABLE NOW',
    title: 'Layout-Preserving Lesson Plan Scanner',
    description: 'Photograph or upload printed, handwritten, PDF, or Word plans while keeping table structure.',
    tab: 'assistant',
  },
  {
    id: 'av-companion',
    stage: 'AVAILABLE NOW',
    title: 'AMA_G AI Assistant (Chat, Voice & Live Talking)',
    description: '3-mode teaching companion with guided app tour and intelligent coaching check-ins.',
    tab: 'companion',
  },
  {
    id: 'av-offline',
    stage: 'AVAILABLE NOW',
    title: 'Offline Workspace & Queue Sync',
    description: 'Encrypted per-account local queue that syncs classroom changes back to the cloud automatically.',
    tab: 'dashboard',
  },
  {
    id: 'dev-ocr',
    stage: 'IN DEVELOPMENT',
    title: 'Handwriting Recognition & Bulk Batch Refinement',
    description: 'Improving multi-column handwritten sheet alignment and faster batch export checks.',
  },
  {
    id: 'dev-live',
    stage: 'IN DEVELOPMENT',
    title: 'Smoother Mobile Voice Cadence & Teaching Memory',
    description: 'Refining voice latency and subject-specific curriculum suggestions across terms.',
  },
  {
    id: 'cs-parent-comm',
    stage: 'COMING SOON',
    title: 'Parent Communication (Planned · Not Active)',
    description: 'Structured, teacher-approved classroom announcements and daily learner updates.',
  },
  {
    id: 'cs-ai-msg',
    stage: 'COMING SOON',
    title: 'Teacher-Controlled AI Classroom Assistant (Not Active)',
    description: 'Draft short classroom updates reviewed and approved strictly by the teacher before sharing.',
  },
  {
    id: 'cs-reactions',
    stage: 'COMING SOON',
    title: 'Parent Reactions & Acknowledgements (Not Active)',
    description: 'One-tap parent confirmation reactions on teacher-shared updates.',
  },
  {
    id: 'fv-portal',
    stage: 'FUTURE VISION',
    title: 'Parent Test Results Portal (With Exam Marks Privacy Rule)',
    description:
      'Planned view for teacher-selected continuous assessment updates—strictly keeping formal examination marks private.',
  },
  {
    id: 'fv-meetings',
    stage: 'FUTURE VISION',
    title: "Online Parents' Meetings (Not Active)",
    description: 'Scheduled virtual parent-teacher consultation slots integrated into teacher planning.',
  },
  {
    id: 'fv-innovations',
    stage: 'FUTURE VISION',
    title: 'More Educational Innovations',
    description: 'Additional classroom workflow tools shaped directly by educator feature suggestions.',
  },
];

interface FutureConceptDef {
  number: string;
  title: string;
  badge: string;
  description: string;
  highlight?: string;
}

const FUTURE_CONCEPTS: FutureConceptDef[] = [
  {
    number: '01',
    title: 'Parent Communication',
    badge: 'COMING SOON · NOT ACTIVE',
    description:
      'Give teachers a simple, structured channel to send approved classroom announcements and routine progress notes to parents without sharing private phone numbers.',
  },
  {
    number: '02',
    title: 'Teacher-Controlled AI Classroom Assistant',
    badge: 'PLANNED CONCEPT · NOT ACTIVE',
    description:
      'An AI assistant controlled strictly by the teacher to help draft warm, respectful parent check-in notes that are only sent after explicit teacher approval.',
    highlight:
      'Concept Preview Only: "Your child had a good day today. Everything went well." → Parent acknowledgement reaction: "I have seen this message."',
  },
  {
    number: '03',
    title: 'Parent Reactions & Classroom Updates',
    badge: 'COMING SOON · NOT ACTIVE',
    description:
      'Simple parent reaction buttons so teachers can confirm at a glance when parents have seen an announcement or classroom update.',
  },
  {
    number: '04',
    title: 'Parent Test Results Portal',
    badge: 'PLANNED · STRICT PRIVACY RULE',
    description:
      'A planned portal for sharing selected classwork feedback, strictly governed by the Examination Marks Privacy Rule.',
    highlight:
      'Examination Marks Privacy Rule: Formal examination marks stay completely private and protected—they are never exposed on any parent portal.',
  },
  {
    number: '05',
    title: "Online Parents' Meetings",
    badge: 'FUTURE VISION · NOT ACTIVE',
    description:
      'Organized virtual consultation scheduling so busy teachers and parents can hold structured online check-ins seamlessly.',
  },
  {
    number: '06',
    title: 'More Educational Innovations',
    badge: 'FUTURE VISION · NOT ACTIVE',
    description:
      'New smart teaching aids, term analytics, and regional curriculum workflows prioritized directly from suggestions submitted by AMA_G AI educators.',
  },
];

const WHATS_NEW = [
  'Added dedicated AMA_G AI ASSISTANT ("Your Personal Intelligent Teaching Companion.") with AI Chat, Voice to Chat, and Live Back-and-Forth Talking.',
  'Added Interactive Guided App Tour ("Guide Me Through the App") that switches sections and highlights controls step by step.',
  'Added Intelligent Teaching Coach check-ins with tailored workflow shortcuts and an option to turn motivational prompts off.',
  'Upgraded Workspace Hub with real document statistics, Recent Activity reopen/rename/delete, and pinned tools.',
  'Added Upcoming Features showcase with the narrated HD explainer MP4 video and Teacher Feature Suggestions.',
];

const SUGGESTION_AREAS = [
  'Marks Scanner & OCR',
  'Tests, Exams & Memos',
  'Lesson Plan Layout & AI',
  'Excel & Grade Calculations',
  'Parent & School Features',
  'AI Companion & Voice',
  'Other App Change',
] as const;

const SUGGESTION_STARTERS = [
  'Scan multiple mark sheet pages in one batch',
  'Support custom school grading symbols and term weights',
  'Import learner rosters straight from an Excel or CSV file',
  'Allow parent homework & attendance acknowledgements',
];

export const EarlyAccessRoadmapView: React.FC<EarlyAccessRoadmapViewProps> = ({
  userId,
  userEmail,
  isSignedIn,
  onSignIn,
  onNavigateTab,
}) => {
  const [pricing, setPricing] = useState<PlannedPricingConfig>(loadPricingConfig);
  const [editingPricing, setEditingPricing] = useState(false);
  const [pricingSavedMsg, setPricingSavedMsg] = useState('');

  // Teacher Upcoming Feature Suggestions state
  const [neededArea, setNeededArea] = useState<string>(SUGGESTION_AREAS[0]);
  const [priority, setPriority] = useState<'Most Needed' | 'High Priority' | 'Helpful Improvement'>(
    'Most Needed'
  );
  const [suggestionText, setSuggestionText] = useState('');
  const [submittingSuggestion, setSubmittingSuggestion] = useState(false);
  const [suggestionResult, setSuggestionResult] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [mySuggestions, setMySuggestions] = useState<FeatureSuggestionRecord[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Feedback / Report a Problem state
  const [feedbackKind, setFeedbackKind] = useState<'feedback' | 'bug_report'>('feedback');
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState('General Early Access Feedback');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackResult, setFeedbackResult] = useState<{type: 'ok' | 'err'; text: string} | null>(null);

  // Interactive Roadmap filter
  const [stageFilter, setStageFilter] = useState<RoadmapStage>('ALL');

  const isCreatorAdmin =
    !userEmail ||
    userEmail.toLowerCase() === 'gameramag08@gmail.com' ||
    editingPricing;

  useEffect(() => {
    if (!isSignedIn || !userId) {
      setMySuggestions([]);
      return;
    }
    let active = true;
    setLoadingSuggestions(true);
    void loadMyFeatureSuggestions(userId)
      .then((items) => {
        if (active) setMySuggestions(items);
      })
      .catch((err) => {
        console.error('Could not load saved suggestions:', err);
      })
      .finally(() => {
        if (active) setLoadingSuggestions(false);
      });
    return () => {
      active = false;
    };
  }, [isSignedIn, userId]);

  const handleSavePricing = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PRICING_STORAGE_KEY, JSON.stringify(pricing));
    }
    setEditingPricing(false);
    setPricingSavedMsg('Planned pricing notice updated locally on this administrator profile.');
    window.setTimeout(() => setPricingSavedMsg(''), 3500);
  };

  const handleResetPricing = () => {
    setPricing(DEFAULT_PRICING_CONFIG);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(PRICING_STORAGE_KEY);
    }
    setEditingPricing(false);
  };

  const handleOpenFeedback = (kind: 'feedback' | 'bug_report') => {
    setFeedbackKind(kind);
    setFeedbackCategory(
      kind === 'bug_report' ? 'Bug / Unexpected Issue' : 'Feature Suggestion / Praise'
    );
    setFeedbackResult(null);
    setFeedbackOpen(true);
  };

  const handleSubmitSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setSubmittingSuggestion(true);
    setSuggestionResult(null);
    try {
      const saved = await submitFeatureSuggestion(userId, {
        priority,
        neededArea,
        suggestion: suggestionText,
      });
      setMySuggestions((prev) => [saved, ...prev]);
      setSuggestionText('');
      setSuggestionResult({
        type: 'ok',
        text: 'Thank you! Your upcoming feature suggestion has been saved so Lucas Amagola can prioritize what teachers need most.',
      });
    } catch (err) {
      setSuggestionResult({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not save suggestion right now.',
      });
    } finally {
      setSubmittingSuggestion(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setSubmittingFeedback(true);
    setFeedbackResult(null);
    try {
      await submitEarlyAccessFeedback(userId, {
        kind: feedbackKind,
        category: feedbackCategory,
        message: feedbackMessage,
      });
      setFeedbackMessage('');
      setFeedbackResult({
        type: 'ok',
        text:
          feedbackKind === 'bug_report'
            ? 'Thank you! Your problem report has been saved securely for Lucas Amagola to review.'
            : 'Thank you for sharing your Early Access feedback! It has been saved securely.',
      });
    } catch (err) {
      setFeedbackResult({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not save feedback right now.',
      });
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const filteredRoadmap =
    stageFilter === 'ALL'
      ? ROADMAP_ITEMS
      : ROADMAP_ITEMS.filter((item) => item.stage === stageFilter);

  const stageStyle = (stage: Exclude<RoadmapStage, 'ALL'>) => {
    switch (stage) {
      case 'AVAILABLE NOW':
        return 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200';
      case 'IN DEVELOPMENT':
        return 'border-sky-400/35 bg-sky-500/15 text-sky-200';
      case 'COMING SOON':
        return 'border-amber-400/35 bg-amber-500/10 text-amber-200';
      case 'FUTURE VISION':
        return 'border-zinc-600/60 bg-zinc-800/70 text-zinc-300';
    }
  };

  const scrollToSection = (id: string) => {
    if (typeof document === 'undefined') return;
    document.getElementById(id)?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  return (
    <div className="space-y-8 max-w-6xl">
      {/* 1. UPCOMING FEATURES & EARLY ACCESS HEADER BANNER */}
      <section className="glass-obsidian glass-blue-glow rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-500/15 px-3 py-1 text-xs font-bold tracking-wide text-sky-200">
                <Sparkles className="w-3.5 h-3.5" />
                UPCOMING FEATURES &amp; EARLY ACCESS
              </span>
              <span className="rounded-lg border border-zinc-700 bg-black/60 px-2.5 py-1 text-xs font-mono-tabular text-zinc-300">
                {pricing.earlyAccessVersion}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight silver-text-gradient">
              AMA_G AI – Upcoming Features, Explainer Video &amp; Teacher Suggestions
            </h1>
            <p className="text-sm sm:text-base text-zinc-200 leading-relaxed max-w-3xl">
              Watch our narrated MP4 walkthrough, preview upcoming tools for teachers and schools, and tell us directly what features or app changes you need most.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection('teacher-suggestions-section')}
              className="silver-cta inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
            >
              <Lightbulb className="w-4 h-4" />
              Suggest a Feature
            </button>
            <button
              type="button"
              onClick={() => handleOpenFeedback('feedback')}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-100 hover:bg-zinc-800 min-h-[44px] cursor-pointer"
            >
              <MessageSquareHeart className="w-4 h-4 text-sky-300" />
              Share Feedback
            </button>
            <button
              type="button"
              onClick={() => handleOpenFeedback('bug_report')}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-100 hover:bg-zinc-800 min-h-[44px] cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4 text-amber-300" />
              Report a Problem
            </button>
          </div>
        </div>

        {/* Interactive Feedback / Problem Report Form */}
        {feedbackOpen && (
          <div className="rounded-2xl border border-sky-400/30 bg-black/70 p-5 space-y-4 animate-view-enter">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-white">
                  {feedbackKind === 'bug_report'
                    ? 'Report a Problem During Early Access'
                    : 'Share Your Early Access Feedback'}
                </h2>
                <p className="text-xs text-zinc-400">
                  Submissions are saved securely to help improve AMA_G AI for educators.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Close
              </button>
            </div>

            {!isSignedIn ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/90 p-4">
                <p className="text-xs text-zinc-300">
                  Sign in with your Google account to submit verified feedback or report a problem.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="silver-cta rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer shrink-0"
                >
                  Sign In to Submit
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitFeedback} className="space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Topic / Area</label>
                    <select
                      value={feedbackCategory}
                      onChange={(e) => setFeedbackCategory(e.target.value)}
                      className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                    >
                      <option value="General Early Access Feedback">General Early Access Feedback</option>
                      <option value="AMA_G AI Companion & Voice">AMA_G AI Companion &amp; Voice</option>
                      <option value="Marks Scanner">Marks Scanner</option>
                      <option value="Test & Memorandum Generator">Test &amp; Memorandum Generator</option>
                      <option value="Lesson Plan Scanner">Lesson Plan Scanner</option>
                      <option value="Smart Mark Calculator / Excel">Smart Mark Calculator / Excel</option>
                      <option value="Bug / Unexpected Issue">Bug / Unexpected Issue</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    {feedbackKind === 'bug_report'
                      ? 'Describe what happened and what you expected'
                      : 'Tell us what you love or what we should build next'}
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={feedbackMessage}
                    onChange={(e) => setFeedbackMessage(e.target.value)}
                    placeholder="Write clearly so we can act on your suggestion..."
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-xs sm:text-sm text-white focus:outline-none focus:border-sky-400/60"
                  />
                </div>
                {feedbackResult && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                      feedbackResult.type === 'ok'
                        ? 'border-emerald-500/35 bg-emerald-950/40 text-emerald-200'
                        : 'border-red-500/35 bg-red-950/40 text-red-200'
                    }`}
                  >
                    {feedbackResult.text}
                  </div>
                )}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingFeedback || !feedbackMessage.trim()}
                    className="silver-cta inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold min-h-[40px] cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submittingFeedback ? 'Submitting...' : 'Submit Safely'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* What's New */}
        <div className="rounded-2xl border border-zinc-800 bg-black/50 p-5 space-y-3">
          <p className="text-xs font-semibold text-sky-300">
            What&rsquo;s New in {pricing.earlyAccessVersion}
          </p>
          <ul className="grid sm:grid-cols-2 gap-2.5 text-xs text-zinc-300">
            {WHATS_NEW.map((entry) => (
              <li key={entry} className="flex items-start gap-2 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{entry}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 2. UPCOMING FEATURES + MP4 EXPLAINER VIDEO SECTION */}
      <section
        id="upcoming-features-section"
        className="glass-obsidian glass-blue-glow rounded-3xl p-6 sm:p-8 space-y-7"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-zinc-800/80 pb-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-amber-300/90 flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4" />
              Upcoming Features · Video Walkthrough &amp; Coming Soon Concepts
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2.5">
              <Film className="w-5 h-5 text-sky-300 shrink-0" />
              <span>Upcoming Features &amp; Official Explainer Video (.mp4)</span>
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-3xl">
              Watch the complete MP4 explainer video covering every working tool and upcoming classroom innovation, then explore what is currently in development and planned next.
            </p>
          </div>
        </div>

        {/* MP4 Explainer Video Embedded Directly Inside Upcoming Features */}
        <div className="rounded-2xl border border-sky-400/25 bg-black/55 p-5 sm:p-6">
          <ExplainerVideoPlayer compact />
        </div>

        {/* Upcoming Concepts Grid */}
        <div className="space-y-3">
          <p className="text-xs font-semibold text-zinc-300">
            Upcoming Capabilities · Display Only (Not Yet Active)
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {FUTURE_CONCEPTS.map((item) => (
              <div
                key={item.number}
                className="rounded-2xl border border-zinc-800 bg-black/50 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-xs font-bold text-zinc-500">
                      {item.number}
                    </span>
                    <span className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    {item.number === '04' ? (
                      <Lock className="w-4 h-4 text-amber-300 shrink-0" />
                    ) : (
                      <Users className="w-4 h-4 text-sky-300 shrink-0" />
                    )}
                    <span>{item.title}</span>
                  </h3>
                  <p className="text-xs text-zinc-300 leading-relaxed">{item.description}</p>
                </div>

                {item.highlight && (
                  <div className="rounded-xl border border-zinc-700/80 bg-zinc-950/90 p-3 text-[11px] text-zinc-300 leading-relaxed flex items-start gap-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                    <span>{item.highlight}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. TEACHER SUGGESTIONS FOR UPCOMING FEATURES ("WHAT DO YOU NEED MOST?") */}
      <section
        id="teacher-suggestions-section"
        className="glass-obsidian glass-blue-glow rounded-3xl p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-zinc-800/80 pb-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
              <Lightbulb className="w-4 h-4" />
              Educator Input · Help Shape What We Build Next
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              Teacher Suggestions for Upcoming Features
            </h2>
            <p className="text-xs sm:text-sm text-zinc-300 max-w-3xl">
              Tell us what teachers need mostly and what changes are needed in AMA_G AI. Every suggestion is saved directly so upcoming updates solve real classroom challenges first.
            </p>
          </div>
        </div>

        {!isSignedIn ? (
          <div className="rounded-2xl border border-sky-400/25 bg-black/55 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-bold text-white">
                Sign in to submit your feature suggestion
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400">
                Verified teacher accounts keep feature requests organized and prevent spam.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] shrink-0 cursor-pointer"
            >
              Sign In with Google to Suggest
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitSuggestion} className="space-y-5">
            {/* Step 1: Area most needed */}
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-zinc-200">
                1. Which part of AMA_G AI needs new features or changes most?
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {SUGGESTION_AREAS.map((area) => {
                  const selected = neededArea === area;
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => setNeededArea(area)}
                      className={`text-left rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition cursor-pointer min-h-[42px] ${
                        selected
                          ? 'border-sky-400/60 bg-sky-500/15 text-white'
                          : 'border-zinc-800 bg-black/45 text-zinc-300 hover:border-zinc-600 hover:text-white'
                      }`}
                    >
                      {area}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Priority */}
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-zinc-200">
                2. How urgent is this feature or change for your teaching workflow?
              </label>
              <div className="flex flex-wrap gap-2.5">
                {(['Most Needed', 'High Priority', 'Helpful Improvement'] as const).map((level) => {
                  const selected = priority === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setPriority(level)}
                      className={`rounded-xl border px-4 py-2 text-xs font-semibold transition cursor-pointer min-h-[40px] ${
                        selected
                          ? 'border-zinc-200 bg-zinc-100 text-zinc-950'
                          : 'border-zinc-800 bg-black/45 text-zinc-300 hover:border-zinc-600 hover:text-white'
                      }`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Details + Quick Ideas */}
            <div className="space-y-2.5">
              <label htmlFor="teacher-suggestion-input" className="block text-xs font-semibold text-zinc-200">
                3. Describe the upcoming feature or change you need most
              </label>
              <div className="flex flex-wrap gap-2">
                {SUGGESTION_STARTERS.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() =>
                      setSuggestionText((prev) =>
                        prev.trim() ? `${prev.trim()}\n${starter}` : starter
                      )
                    }
                    className="rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-[11px] text-zinc-300 hover:border-zinc-600 hover:text-white transition cursor-pointer"
                  >
                    + {starter}
                  </button>
                ))}
              </div>
              <textarea
                id="teacher-suggestion-input"
                rows={4}
                required
                value={suggestionText}
                onChange={(e) => setSuggestionText(e.target.value)}
                placeholder="Example: In the Marks Scanner, please let me scan two pages of one class roster and combine them into one Excel sheet automatically..."
                className="w-full rounded-2xl border border-zinc-700 bg-zinc-950/90 p-3.5 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-400/60"
              />
            </div>

            {suggestionResult && (
              <div
                className={`rounded-xl border px-4 py-3 text-xs ${
                  suggestionResult.type === 'ok'
                    ? 'border-emerald-500/35 bg-emerald-950/40 text-emerald-200'
                    : 'border-red-500/35 bg-red-950/40 text-red-200'
                }`}
              >
                {suggestionResult.text}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-zinc-400">
                Saved directly to your AMA_G AI educator suggestion log for Lucas Amagola.
              </p>
              <button
                type="submit"
                disabled={submittingSuggestion || !suggestionText.trim()}
                className="silver-cta inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {submittingSuggestion ? 'Saving Suggestion...' : 'Submit Feature Suggestion'}
              </button>
            </div>
          </form>
        )}

        {/* Teacher's Submitted Suggestions List */}
        {isSignedIn && (loadingSuggestions || mySuggestions.length > 0) && (
          <div className="border-t border-zinc-800/80 pt-5 space-y-3">
            <h3 className="text-xs font-semibold text-zinc-300">
              Your Submitted Feature Suggestions ({mySuggestions.length})
            </h3>
            {loadingSuggestions ? (
              <p className="text-xs text-zinc-500">Loading your saved suggestions...</p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {mySuggestions.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-zinc-800 bg-black/50 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-sky-300">
                        {item.neededArea}
                      </span>
                      <span className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-zinc-200">
                        {item.priority}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap">
                      {item.suggestion}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4. INTERACTIVE ROADMAP */}
      <section className="glass-obsidian rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-sky-300">Transparent Product Progress</p>
            <h2 className="text-xl sm:text-2xl font-bold text-white">Interactive Development Roadmap</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Filter by stage to see what is working right now versus what is planned for future releases.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-black/60 border border-zinc-800">
            {(
              ['ALL', 'AVAILABLE NOW', 'IN DEVELOPMENT', 'COMING SOON', 'FUTURE VISION'] as const
            ).map((stage) => (
              <button
                key={stage}
                type="button"
                onClick={() => setStageFilter(stage)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  stageFilter === stage
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {stage === 'ALL' ? 'All Stages' : stage}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {filteredRoadmap.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-zinc-800 bg-black/50 p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <span
                  className={`inline-block rounded-lg border px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${stageStyle(
                    item.stage
                  )}`}
                >
                  {item.stage}
                </span>
                <h3 className="text-sm sm:text-base font-bold text-white">{item.title}</h3>
                <p className="text-xs text-zinc-300 leading-relaxed">{item.description}</p>
              </div>

              {item.tab && item.stage === 'AVAILABLE NOW' && (
                <button
                  type="button"
                  onClick={() => onNavigateTab(item.tab!)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 hover:text-sky-200 w-fit pt-1 cursor-pointer"
                >
                  <span>Open Working Feature</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 5. PAID APPLICATION NOTICE & ADMIN-EDITABLE PRICING INFO */}
      <section className="glass-obsidian rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
              <BadgeInfo className="w-4 h-4 text-sky-300" />
              <span>Platform Pricing Notice &amp; Future Plans</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              {pricing.noticeHeadline}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-300 max-w-3xl leading-relaxed">
              {pricing.noticeBody}
            </p>
          </div>

          {isCreatorAdmin && (
            <button
              type="button"
              onClick={() => setEditingPricing(!editingPricing)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:text-white min-h-[38px] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-sky-300" />
              {editingPricing ? 'Cancel Pricing Edit' : 'Admin: Edit Planned Pricing'}
            </button>
          )}
        </div>

        {pricingSavedMsg && (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-2.5 text-xs text-emerald-200">
            {pricingSavedMsg}
          </div>
        )}

        {editingPricing ? (
          <div className="rounded-2xl border border-sky-400/30 bg-black/70 p-5 space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Early Access Version Tag</label>
                <input
                  type="text"
                  value={pricing.earlyAccessVersion}
                  onChange={(e) => setPricing({...pricing, earlyAccessVersion: e.target.value})}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Headline</label>
                <input
                  type="text"
                  value={pricing.noticeHeadline}
                  onChange={(e) => setPricing({...pricing, noticeHeadline: e.target.value})}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Platform Notice Text</label>
              <textarea
                rows={2}
                value={pricing.noticeBody}
                onChange={(e) => setPricing({...pricing, noticeBody: e.target.value})}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-xs text-white"
              />
            </div>

            <div className="grid md:grid-cols-3 gap-3">
              {pricing.tiers.map((tier, idx) => (
                <div key={tier.id} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-2">
                  <input
                    type="text"
                    value={tier.name}
                    onChange={(e) => {
                      const next = [...pricing.tiers];
                      next[idx] = {...tier, name: e.target.value};
                      setPricing({...pricing, tiers: next});
                    }}
                    className="w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-1.5 text-xs font-semibold text-white"
                  />
                  <input
                    type="text"
                    value={tier.priceLabel}
                    onChange={(e) => {
                      const next = [...pricing.tiers];
                      next[idx] = {...tier, priceLabel: e.target.value};
                      setPricing({...pricing, tiers: next});
                    }}
                    className="w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-1.5 text-xs text-sky-200"
                  />
                  <textarea
                    rows={2}
                    value={tier.summary}
                    onChange={(e) => {
                      const next = [...pricing.tiers];
                      next[idx] = {...tier, summary: e.target.value};
                      setPricing({...pricing, tiers: next});
                    }}
                    className="w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-1.5 text-xs text-zinc-300"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleResetPricing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-300 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Default Notice
              </button>
              <button
                type="button"
                onClick={handleSavePricing}
                className="silver-cta inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Planned Pricing Info
              </button>
            </div>
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-4">
            {pricing.tiers.map((tier) => (
              <div
                key={tier.id}
                className="rounded-2xl border border-zinc-800 bg-black/50 p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <h3 className="text-sm font-bold text-white">{tier.name}</h3>
                  <p className="text-base font-extrabold text-sky-200">{tier.priceLabel}</p>
                  <p className="text-[11px] text-zinc-400">{tier.billingNote}</p>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed border-t border-zinc-800/80 pt-3">
                  {tier.summary}
                </p>
              </div>
            ))}
          </div>
        )}

        <p className="text-[11px] text-zinc-500">
          Early Access Notice: No payments, billing forms, or subscriptions are charged right now. Pricing plans will only take effect after full public release.
        </p>
      </section>
    </div>
  );
};
