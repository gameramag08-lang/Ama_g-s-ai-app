import React, {useEffect, useRef, useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  MessageSquarePlus,
  Play,
  RotateCcw,
  ScanLine,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

export type IntroVideoStage = 'tutorial' | 'early_access';

interface WelcomeOverlayProps {
  isOpen: boolean;
  initialVideo?: IntroVideoStage;
  onStartJourney: () => void;
  onExploreApp: () => void;
  onOpenRoadmap?: () => void;
}

const BUBBLE_GUIDE_ITEMS = [
  {
    id: 'scanner',
    title: 'Marks Scanner',
    detail: 'Snap paper mark sheets & extract scores straight to Excel.',
    icon: ScanLine,
  },
  {
    id: 'tests',
    title: 'Test Generator',
    detail: 'Upload curriculum pages, 18 subjects, printable test + memo PDFs.',
    icon: FileText,
  },
  {
    id: 'excel',
    title: 'Excel Gradebook',
    detail: 'Automatic percentages, averages, pass rates & offline .xlsx export.',
    icon: FileSpreadsheet,
  },
  {
    id: 'ai',
    title: 'AI Chat & Voice',
    detail: 'Fast streaming chat, hands-free voice, and layout-preserving lessons.',
    icon: Sparkles,
  },
];

const VIDEO_META: Record<
  IntroVideoStage,
  {
    src: string;
    poster: string;
    stepLabel: string;
    title: string;
    subtitle: string;
    durationLabel: string;
  }
> = {
  tutorial: {
    src: '/ama_g_ai_bubble_tutorial.mp4',
    poster: '/ama_g_ai_bubble_poster.jpg',
    stepLabel: '1. Bubble Tutorial',
    title: 'Quick Guideline Bubble Tutorial',
    subtitle:
      'A short narrated bubble walkthrough showing what each tool inside AMA_G AI is used for.',
    durationLabel: '0:58',
  },
  early_access: {
    src: '/ama_g_ai_early_access.mp4',
    poster: '/ama_g_ai_early_access_poster.jpg',
    stepLabel: '2. Early Access Message',
    title: 'Early Access Notice for HODs, Principals & Teachers',
    subtitle:
      'An honest note from the creator: AMA_G AI is not officially finished yet—some features may have bugs while core tools work just fine.',
    durationLabel: '0:42',
  },
};

export const WelcomeOverlay: React.FC<WelcomeOverlayProps> = ({
  isOpen,
  initialVideo = 'tutorial',
  onStartJourney,
  onExploreApp,
  onOpenRoadmap,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [stage, setStage] = useState<IntroVideoStage>(initialVideo);
  const [isMuted, setIsMuted] = useState(false);
  const [needsTapToUnmute, setNeedsTapToUnmute] = useState(false);
  const [tutorialCompleted, setTutorialCompleted] = useState(false);
  const [earlyAccessCompleted, setEarlyAccessCompleted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  // Sync stage whenever modal opens with a specific requested video
  useEffect(() => {
    if (!isOpen) return;
    setStage(initialVideo);
    setAutoplayBlocked(false);
  }, [isOpen, initialVideo]);

  // Attempt graceful autoplay (try unmuted first, fall back to muted if browser blocks it)
  useEffect(() => {
    if (!isOpen) return;
    const el = videoRef.current;
    if (!el) return;

    let cancelled = false;
    el.currentTime = 0;
    el.muted = isMuted;

    const attemptPlay = async () => {
      try {
        await el.play();
        if (!cancelled) {
          setAutoplayBlocked(false);
          setNeedsTapToUnmute(el.muted);
        }
      } catch {
        // Browsers often block unmuted autoplay until user interacts
        if (cancelled) return;
        el.muted = true;
        setIsMuted(true);
        setNeedsTapToUnmute(true);
        try {
          await el.play();
          if (!cancelled) setAutoplayBlocked(false);
        } catch {
          if (!cancelled) setAutoplayBlocked(true);
        }
      }
    };

    void attemptPlay();

    return () => {
      cancelled = true;
    };
    // Only re-run when opening or switching between the two videos
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, stage]);

  if (!isOpen) return null;

  const activeMeta = VIDEO_META[stage];

  const handleToggleMute = () => {
    const el = videoRef.current;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    setNeedsTapToUnmute(false);
    if (el) {
      el.muted = nextMuted;
      if (!nextMuted && el.paused) {
        void el.play().catch(() => undefined);
      }
    }
  };

  const handleReplay = () => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = 0;
    setAutoplayBlocked(false);
    void el.play().catch(() => undefined);
  };

  const handleVideoEnded = () => {
    if (stage === 'tutorial') {
      setTutorialCompleted(true);
      // Automatically present the second AI Early Access video after the tutorial finishes
      setStage('early_access');
    } else {
      setEarlyAccessCompleted(true);
    }
  };

  const handleManualStart = () => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = false;
    setIsMuted(false);
    setNeedsTapToUnmute(false);
    setAutoplayBlocked(false);
    void el.play().catch(() => undefined);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050507]/95 backdrop-blur-xl overflow-y-auto flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-headline"
    >
      <div className="glass-obsidian animate-modal-enter rounded-3xl max-w-6xl w-full overflow-hidden border border-zinc-700/75 my-auto shadow-[0_24px_80px_rgba(0,0,0,0.8)]">
        {/* Top Bar with Brand + 2-Stage Video Stepper + Close */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-7 py-4 border-b border-zinc-800/80 bg-black/50">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="AMA_G AI"
              className="w-9 h-9 rounded-xl border border-zinc-600/70 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-white tracking-tight truncate">
                AMA_G AI · Early Access Introduction
              </p>
              <p className="text-[11px] text-zinc-400 truncate">
                Watch the quick bubble guide, then the Early Access message for educators.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex items-center rounded-xl border border-zinc-800 bg-zinc-950/90 p-1 gap-1">
              <button
                type="button"
                onClick={() => setStage('tutorial')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer min-h-[34px] ${
                  stage === 'tutorial'
                    ? 'bg-sky-500/20 text-sky-100 border border-sky-400/40'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {tutorialCompleted && stage !== 'tutorial' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>1. Bubble Tutorial</span>
                <span className="font-mono-tabular text-[10px] opacity-75">
                  {VIDEO_META.tutorial.durationLabel}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setStage('early_access')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer min-h-[34px] ${
                  stage === 'early_access'
                    ? 'bg-amber-500/20 text-amber-100 border border-amber-400/45'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {earlyAccessCompleted && stage !== 'early_access' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>2. Early Access Video</span>
                <span className="font-mono-tabular text-[10px] opacity-75">
                  {VIDEO_META.early_access.durationLabel}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={onExploreApp}
              aria-label="Close introduction"
              className="w-9 h-9 rounded-xl border border-zinc-800 bg-zinc-900/80 text-zinc-400 hover:text-white hover:border-zinc-600 flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-12 items-stretch">
          {/* Left: Featured AI Video Player */}
          <div className="lg:col-span-8 p-4 sm:p-6 bg-gradient-to-b from-zinc-950/90 to-black flex flex-col gap-4">
            <div className="relative rounded-2xl overflow-hidden border border-zinc-700/70 bg-black aspect-video shadow-inner">
              <video
                ref={videoRef}
                key={activeMeta.src}
                src={activeMeta.src}
                poster={activeMeta.poster}
                playsInline
                controls
                onEnded={handleVideoEnded}
                onVolumeChange={(e) => {
                  const muted = e.currentTarget.muted;
                  setIsMuted(muted);
                  if (!muted) setNeedsTapToUnmute(false);
                }}
                className="w-full h-full object-contain bg-black"
              />

              {/* Tap-to-unmute overlay chip when browser forced muted autoplay */}
              {needsTapToUnmute && !autoplayBlocked && (
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-xl border border-sky-400/60 bg-black/85 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-sky-100 shadow-lg hover:bg-sky-950/90 transition cursor-pointer animate-pulse"
                >
                  <VolumeX className="w-4 h-4 text-sky-300" />
                  Tap to Unmute Narration
                </button>
              )}

              {/* Fallback play overlay if browser completely blocked autoplay */}
              {autoplayBlocked && (
                <button
                  type="button"
                  onClick={handleManualStart}
                  className="absolute inset-0 bg-black/55 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3 text-white cursor-pointer hover:bg-black/45 transition"
                >
                  <span className="w-16 h-16 rounded-full bg-sky-500/90 border border-white/30 flex items-center justify-center shadow-[0_0_32px_rgba(56,189,248,0.45)]">
                    <Play className="w-7 h-7 fill-white text-white ml-1" />
                  </span>
                  <span className="text-sm font-semibold">
                    Play {stage === 'tutorial' ? 'Bubble Tutorial Video' : 'Early Access Video'}
                  </span>
                </button>
              )}
            </div>

            {/* Video Meta + Quick Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      stage === 'tutorial' ? 'bg-sky-400' : 'bg-amber-400'
                    }`}
                  />
                  <h1
                    id="welcome-headline"
                    className="text-base sm:text-lg font-bold text-white leading-snug"
                  >
                    {activeMeta.title}
                  </h1>
                </div>
                <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                  {activeMeta.subtitle}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900/80 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition min-h-[38px] cursor-pointer"
                >
                  {isMuted ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-zinc-400" />
                      Unmute
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-sky-300" />
                      Sound On
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleReplay}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900/80 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition min-h-[38px] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Replay
                </button>
                {stage === 'tutorial' && (
                  <button
                    type="button"
                    onClick={() => setStage('early_access')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/25 transition min-h-[38px] cursor-pointer"
                  >
                    Next: Early Access
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right: Contextual Bubble Guide OR Early Access Review Card + Action CTAs */}
          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-zinc-800/90 bg-zinc-950/75 p-5 sm:p-6 flex flex-col justify-between gap-5">
            {stage === 'tutorial' ? (
              <div className="space-y-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold text-sky-300 uppercase tracking-wider">
                    Bubble Guide Overview
                  </p>
                  <h2 className="text-base font-bold text-white">
                    What Each Tool Is Used For
                  </h2>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    When this short guide finishes, the Early Access message for HODs, principals, and teachers will play automatically.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {BUBBLE_GUIDE_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-zinc-800/90 bg-black/60 p-3 flex items-start gap-3"
                      >
                        <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center shrink-0 mt-0.5">
                          <Icon className="w-4 h-4 text-sky-300" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white">{item.title}</p>
                          <p className="text-[11px] text-zinc-400 leading-snug mt-0.5">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl border border-amber-400/40 bg-amber-950/25 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-bold uppercase tracking-wide">
                      Early Access · Not Final Yet
                    </span>
                  </div>
                  <p className="text-xs text-zinc-200 leading-relaxed">
                    This is an Early Access version of <strong>AMA_G AI</strong>. There might be bugs and some features may not work properly yet—while core teaching tools already work just fine.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="rounded-2xl border border-zinc-800 bg-black/60 p-3.5 space-y-1">
                    <p className="text-xs font-semibold text-sky-200">
                      Made for School Reviewers
                    </p>
                    <p className="text-[11px] text-zinc-300 leading-relaxed">
                      Built by <strong>Lucas Amagola (K.S.S., Walvis Bay)</strong> specifically for <strong>HODs, principals, and fellow teachers</strong> to test and review this app firsthand.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-zinc-800 bg-black/60 p-3.5 space-y-1">
                    <p className="text-xs font-semibold text-emerald-300">
                      We Need Your Honest Opinions
                    </p>
                    <p className="text-[11px] text-zinc-300 leading-relaxed">
                      Tell us what works well, report any bugs, and suggest what features you need most to make AMA_G AI a better place for educators.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Primary Navigation CTAs */}
            <div className="space-y-2.5 pt-4 border-t border-zinc-800/80">
              {onOpenRoadmap && (
                <button
                  type="button"
                  onClick={onOpenRoadmap}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 hover:bg-emerald-500/25 px-4 py-2.5 text-xs sm:text-sm font-semibold text-emerald-100 transition min-h-[44px] cursor-pointer"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  Share Feedback &amp; Suggestions
                </button>
              )}

              <button
                type="button"
                onClick={onStartJourney}
                className="w-full silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold min-h-[46px] cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Start My Journey
              </button>

              <button
                type="button"
                onClick={onExploreApp}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-5 py-2.5 text-xs sm:text-sm font-medium text-zinc-100 hover:bg-zinc-800 transition min-h-[44px] cursor-pointer"
              >
                Explore AMA_G AI
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
