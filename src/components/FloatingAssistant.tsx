import React, {useState} from 'react';
import {
  ArrowRight,
  Bot,
  Calculator,
  FileText,
  FolderKanban,
  Loader2,
  ScanLine,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type {AppTab, AssistantFocusMode, TestFocusMode} from '../types/ama';

interface FloatingAssistantProps {
  isSignedIn: boolean;
  isOnline: boolean;
  getIdToken: () => Promise<string>;
  onNavigate: (
    tab: AppTab,
    options?: {
      testFocus?: TestFocusMode;
      assistantFocus?: AssistantFocusMode;
    }
  ) => void;
  onStartTour?: (tourId: 'full-app') => void;
  onSignIn: () => void;
}

interface QuickGuideItem {
  id: string;
  question: string;
  answer: string;
  actionLabel: string;
  targetTab: AppTab;
  testFocus?: TestFocusMode;
  assistantFocus?: AssistantFocusMode;
  icon: React.ComponentType<{className?: string}>;
}

const QUICK_PROMPTS: QuickGuideItem[] = [
  {
    id: 'create-test',
    question: 'Help me create a test.',
    answer:
      'Open the AI Test Generator to choose your subject, grade level, topic, difficulty, and question mix. AMA_G AI creates the full paper with an answer key and separate Student and Teacher Key PDFs.',
    actionLabel: 'Open AI Test Generator',
    targetTab: 'tests',
    testFocus: 'test',
    icon: FileText,
  },
  {
    id: 'lesson-plan',
    question: 'Help me prepare a lesson plan.',
    answer:
      'In Lesson Plan Creator, you can photograph or upload an existing printed, handwritten, PDF, or Word lesson plan to preserve its exact layout—or quickly draft a structured lesson outline from scratch.',
    actionLabel: 'Open Lesson Plan Creator',
    targetTab: 'assistant',
    assistantFocus: {category: 'lesson', lessonSubTab: 'scanner'},
    icon: Sparkles,
  },
  {
    id: 'calc-marks',
    question: 'Calculate these marks.',
    answer:
      'Open the Smart Mark Calculator (Dynamic Excel Gradebook) to enter or paste learner scores. Percentages, grades, class averages, and pass rates compute automatically, ready for .xlsx or PDF export.',
    actionLabel: 'Open Smart Mark Calculator',
    targetTab: 'excel',
    icon: Calculator,
  },
  {
    id: 'marks-scanner',
    question: 'Explain how to use the Marks Scanner.',
    answer:
      'Open Smart Marks Scanner, click Live Camera (or Upload) with a clear photo of your printed or handwritten mark sheet, then tap Scan and Extract Marks with AI. Review every score and send it straight to Excel.',
    actionLabel: 'Open Smart Marks Scanner',
    targetTab: 'scanner',
    icon: ScanLine,
  },
  {
    id: 'organize-docs',
    question: 'Help me organize my documents.',
    answer:
      'You can reopen, rename, edit, or delete your saved lesson plans, tests, memorandums, worksheets, and mark sheets from Recent Activity on your Hub—or organize classrooms and rosters inside Teacher Dashboard.',
    actionLabel: 'Open Teacher Dashboard',
    targetTab: 'dashboard',
    icon: FolderKanban,
  },
];

function inferRouteForQuery(queryText: string): {
  actionLabel: string;
  targetTab: AppTab;
  testFocus?: TestFocusMode;
  assistantFocus?: AssistantFocusMode;
  fallbackReply: string;
} {
  const q = queryText.toLowerCase();
  if (q.includes('scan') || q.includes('photo') || q.includes('camera')) {
    if (q.includes('lesson')) {
      return {
        actionLabel: 'Open Lesson Plan Creator',
        targetTab: 'assistant',
        assistantFocus: {category: 'lesson', lessonSubTab: 'scanner'},
        fallbackReply:
          'You can scan a printed, handwritten, PDF, or Word lesson plan inside Lesson Plan Creator while keeping the exact original table layout.',
      };
    }
    return {
      actionLabel: 'Open Smart Marks Scanner',
      targetTab: 'scanner',
      fallbackReply:
        'Use Smart Marks Scanner to capture or upload a mark sheet photo, extract scores, verify them, and export to Excel.',
    };
  }
  if (q.includes('memo') || q.includes('rubric') || q.includes('marking')) {
    return {
      actionLabel: 'Open Memorandum Generator',
      targetTab: 'tests',
      testFocus: 'memorandum',
      fallbackReply:
        'Open Memorandum Generator to generate answer keys, marking guidelines, and downloadable Teacher Answer Key PDFs.',
      };
  }
  if (q.includes('worksheet')) {
    return {
      actionLabel: 'Open Worksheet Generator',
      targetTab: 'tests',
      testFocus: 'worksheet',
      fallbackReply:
        'Open Worksheet Generator to build classroom practice sheets with structured exercises and printable student copies.',
    };
  }
  if (q.includes('test') || q.includes('exam') || q.includes('quiz')) {
    return {
      actionLabel: 'Open AI Test Generator',
      targetTab: 'tests',
      testFocus: 'test',
      fallbackReply:
        'Open AI Test Generator to create custom tests with automatic mark allocations and answer keys.',
    };
  }
  if (q.includes('calculat') || q.includes('excel') || q.includes('average') || q.includes('grade')) {
    return {
      actionLabel: 'Open Smart Mark Calculator',
      targetTab: 'excel',
      fallbackReply:
        'Use Smart Mark Calculator (Dynamic Excel Gradebook) to compute learner percentages, pass rates, and export formatted Excel workbooks.',
    };
  }
  if (q.includes('comment') || q.includes('report') || q.includes('feedback')) {
    return {
      actionLabel: 'Open Report Comment Generator',
      targetTab: 'assistant',
      assistantFocus: {category: 'feedback'},
      fallbackReply:
        'Open Report Comment Generator in AI Tools to draft constructive, personalized learner report comments.',
    };
  }
  if (q.includes('lesson') || q.includes('plan')) {
    return {
      actionLabel: 'Open Lesson Plan Creator',
      targetTab: 'assistant',
      assistantFocus: {category: 'lesson', lessonSubTab: 'scanner'},
      fallbackReply:
        'Open Lesson Plan Creator to scan an existing template or draft a fresh lesson plan.',
    };
  }
  return {
    actionLabel: 'Open Teacher Dashboard',
    targetTab: 'dashboard',
    fallbackReply:
      'Explore Teacher Dashboard to manage classrooms, learner lists, and all saved documents.',
  };
}

export const FloatingAssistant: React.FC<FloatingAssistantProps> = ({
  isSignedIn,
  isOnline,
  getIdToken,
  onNavigate,
  onStartTour,
  onSignIn,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [answerText, setAnswerText] = useState(
    'Ask me how to create tests, prepare lesson plans, calculate marks, scan papers, or organize your teaching documents.'
  );
  const [recommendedAction, setRecommendedAction] = useState<{
    label: string;
    tab: AppTab;
    testFocus?: TestFocusMode;
    assistantFocus?: AssistantFocusMode;
  } | null>(null);

  const handleQuickPrompt = (item: QuickGuideItem) => {
    setAnswerText(item.answer);
    setRecommendedAction({
      label: item.actionLabel,
      tab: item.targetTab,
      testFocus: item.testFocus,
      assistantFocus: item.assistantFocus,
    });
  };

  const handleAskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    const route = inferRouteForQuery(trimmed);
    setRecommendedAction({
      label: route.actionLabel,
      tab: route.targetTab,
      testFocus: route.testFocus,
      assistantFocus: route.assistantFocus,
    });

    if (!isSignedIn || !isOnline) {
      setAnswerText(route.fallbackReply);
      setInput('');
      return;
    }

    setLoading(true);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: 'analyze',
          prompt: `Briefly answer this teacher workflow question in 2-3 clear sentences and mention which AMA_G AI tool helps: ${trimmed}`,
        }),
      });
      if (!res.ok) {
        throw new Error(`Assistant request failed (${res.status})`);
      }
      const data = (await res.json()) as {reply?: string};
      setAnswerText(data.reply || route.fallbackReply);
      setInput('');
    } catch {
      setAnswerText(route.fallbackReply);
    } finally {
      setLoading(false);
    }
  };

  const launchRoute = () => {
    if (!recommendedAction) return;
    if (
      !isSignedIn &&
      recommendedAction.tab !== 'roadmap' &&
      recommendedAction.tab !== 'about' &&
      recommendedAction.tab !== 'settings' &&
      recommendedAction.tab !== 'launcher'
    ) {
      setOpen(false);
      onSignIn();
      return;
    }
    onNavigate(recommendedAction.tab, {
      testFocus: recommendedAction.testFocus,
      assistantFocus: recommendedAction.assistantFocus,
    });
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label="Open AMA_G AI Floating Assistant"
        title="Ask AMA_G AI Assistant"
        className="fixed bottom-20 md:bottom-6 left-4 right-auto w-fit z-40 glass-obsidian glass-blue-glow glass-interactive-blue rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-white min-h-[44px] cursor-pointer shadow-2xl"
      >
        <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-sky-500/25 via-zinc-700/70 to-zinc-950 border border-sky-400/35 flex items-center justify-center shrink-0">
          <Bot className="w-4 h-4 text-sky-200" />
        </span>
        <span className="hidden sm:inline">AI Assistant</span>
      </button>

      {open && (
        <aside
          aria-label="AMA_G AI Assistant Panel"
          className="fixed bottom-36 md:bottom-20 left-4 z-40 w-[calc(100vw-2rem)] max-w-md glass-obsidian glass-blue-glow animate-modal-enter rounded-3xl p-5 space-y-4 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500/25 to-zinc-900 border border-sky-400/35 flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5 text-sky-200" />
              </div>
              <div>
                <p className="text-xs font-medium text-sky-300">AMA_G AI Guide</p>
                <h3 className="text-sm font-bold text-white">Interactive Teaching Assistant</h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close AI Assistant"
              className="w-8 h-8 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Prompt Buttons */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleQuickPrompt(item)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-black/60 hover:border-sky-400/40 hover:bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 transition cursor-pointer min-h-[34px]"
                >
                  <Icon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <span>{item.question}</span>
                </button>
              );
            })}
          </div>

          {/* Assistant Response */}
          <div className="rounded-2xl border border-zinc-800 bg-black/65 p-3.5 space-y-3 text-xs text-zinc-200 leading-relaxed max-h-48 overflow-y-auto">
            {loading ? (
              <div className="flex items-center gap-2 text-sky-200">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Thinking through your request...</span>
              </div>
            ) : (
              <p className="whitespace-pre-wrap">{answerText}</p>
            )}

            {recommendedAction && !loading && (
              <button
                type="button"
                onClick={launchRoute}
                className="silver-cta inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold min-h-[36px] cursor-pointer"
              >
                <span>
                  {!isSignedIn ? `Sign In & ${recommendedAction.label}` : recommendedAction.label}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Ask Anything Input */}
          <form onSubmit={handleAskSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask how to scan marks, build tests, or plan lessons..."
              className="flex-1 rounded-xl border border-zinc-700 bg-black/70 px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-400/60"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send assistant question"
              className="silver-cta rounded-xl px-3.5 py-2.5 min-h-[40px] flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-zinc-800/80 text-[11px]">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                if (!isSignedIn) {
                  onSignIn();
                } else {
                  onNavigate('companion');
                }
              }}
              className="text-sky-300 hover:text-sky-200 font-semibold cursor-pointer"
            >
              Open Full Chat &amp; Live Voice →
            </button>
            {onStartTour && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onStartTour('full-app');
                }}
                className="text-zinc-300 hover:text-white font-medium cursor-pointer"
              >
                Guide Me Through App
              </button>
            )}
          </div>
        </aside>
      )}
    </>
  );
};
