import React, {useRef, useState} from 'react';
import {Download, Film, Play} from 'lucide-react';

interface Chapter {
  id: string;
  label: string;
  timeSec: number;
  timeLabel: string;
  kind: 'live' | 'upcoming';
}

const VIDEO_CHAPTERS: Chapter[] = [
  {id: 'intro', label: 'Intro & Mission', timeSec: 0, timeLabel: '0:00', kind: 'live'},
  {id: 'hub', label: 'Workspace Hub', timeSec: 16.7, timeLabel: '0:17', kind: 'live'},
  {id: 'scanner', label: 'Marks Scanner', timeSec: 30.9, timeLabel: '0:31', kind: 'live'},
  {id: 'excel', label: 'Smart Excel', timeSec: 46.4, timeLabel: '0:46', kind: 'live'},
  {id: 'tests', label: 'Tests & Memos', timeSec: 61.2, timeLabel: '1:01', kind: 'live'},
  {id: 'lessons', label: 'Lesson Scanner', timeSec: 75.3, timeLabel: '1:15', kind: 'live'},
  {id: 'companion', label: 'AI Companion & Apps', timeSec: 90.9, timeLabel: '1:31', kind: 'live'},
  {id: 'upcoming', label: 'Coming Soon Vision', timeSec: 106.7, timeLabel: '1:47', kind: 'upcoming'},
  {id: 'closing', label: 'Early Access', timeSec: 125.9, timeLabel: '2:06', kind: 'live'},
];

interface ExplainerVideoPlayerProps {
  compact?: boolean;
}

export const ExplainerVideoPlayer: React.FC<ExplainerVideoPlayerProps> = ({compact = false}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string>('intro');

  const handleJump = (chapter: Chapter) => {
    setActiveChapterId(chapter.id);
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = chapter.timeSec;
    void el.play().catch(() => {});
  };

  return (
    <section
      className={
        compact
          ? 'space-y-4'
          : 'glass-obsidian glass-blue-glow rounded-3xl p-6 sm:p-8 space-y-5'
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
            <Film className="w-4 h-4" />
            Narrated AI Walkthrough · 2m 17s HD Video
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            AMA_G AI Official Explainer Video
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400">
            Watch or download the full narrated overview of every active educator tool and our upcoming Coming Soon roadmap.
          </p>
        </div>

        <a
          href="/ama_g_ai_explainer.mp4"
          download="AMA_G-AI-Explainer-Video.mp4"
          className="silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px]"
        >
          <Download className="w-4 h-4 shrink-0" />
          Download Video (.mp4)
        </a>
      </div>

      <div className="rounded-2xl overflow-hidden border border-zinc-800 bg-black shadow-2xl">
        <video
          ref={videoRef}
          src="/ama_g_ai_explainer.mp4"
          poster="/pwa-512x512.png"
          controls
          playsInline
          preload="metadata"
          className="w-full aspect-video bg-black"
        />
      </div>

      <div className="space-y-2">
        <p className="text-[11px] font-medium text-zinc-400">Jump to Feature Chapter:</p>
        <div className="flex flex-wrap gap-2">
          {VIDEO_CHAPTERS.map((ch) => {
            const active = activeChapterId === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleJump(ch)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'border-sky-400/60 bg-sky-500/20 text-white'
                    : ch.kind === 'upcoming'
                      ? 'border-amber-400/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                      : 'border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-600 hover:text-white'
                }`}
              >
                <Play className="w-3 h-3 shrink-0" />
                <span className="font-mono-tabular text-[11px] opacity-80">{ch.timeLabel}</span>
                <span>{ch.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
