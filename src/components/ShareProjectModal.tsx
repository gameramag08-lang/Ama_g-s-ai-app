import React, {useEffect, useMemo, useState} from 'react';
import {Check, Copy, ExternalLink, Globe, Share2, Sparkles, X} from 'lucide-react';
import type {AppTab} from '../types/ama';

interface ShareProjectModalProps {
  isOpen: boolean;
  initialTab: AppTab;
  onClose: () => void;
  onPreviewSharedExperience: (targetTab: AppTab) => void;
}

interface ShareTargetOption {
  id: AppTab;
  label: string;
  headline: string;
  summary: string;
}

const SHARE_TARGETS: ShareTargetOption[] = [
  {
    id: 'launcher',
    label: 'Full Project Tour & Hub',
    headline: 'AMA_G AI — Teaching & Assessment Suite',
    summary:
      'Interactive overview of AMA_G AI: scan paper marks with your camera, generate dynamic Excel gradebooks, build curriculum tests, and install free on Windows, Android, iPhone, and iPad.',
  },
  {
    id: 'install',
    label: 'Free Device Installation Page',
    headline: 'Install AMA_G AI Free on Windows, Android, iPhone & iPad',
    summary:
      'Step-by-step standalone app installation with offline gradebook support—no app store fees or card required.',
  },
  {
    id: 'scanner',
    label: 'Optical Marks Scanner',
    headline: 'AMA_G AI Optical Marks Scanner',
    summary:
      'Capture printed or handwritten paper mark sheets using your phone or desktop camera and export straight to Excel.',
  },
  {
    id: 'excel',
    label: 'Dynamic Excel Generator',
    headline: 'AMA_G AI Excel Gradebook Studio',
    summary:
      'Build formula-ready .xlsx gradebooks and PDF reports with automatic averages, pass rates, and offline draft protection.',
  },
  {
    id: 'tests',
    label: 'AI Test & Rubric Creator',
    headline: 'AMA_G AI Test & Marking Guide Generator',
    summary:
      'Generate balanced exams with answer keys and rubrics, then print clean Student Papers and Teacher Keys.',
  },
];

const PUBLIC_FALLBACK_URL =
  'https://ais-pre-bm5mbxcrdgiygzqyt6bgno-450294612609.europe-west3.run.app';

export const ShareProjectModal: React.FC<ShareProjectModalProps> = ({
  isOpen,
  initialTab,
  onClose,
  onPreviewSharedExperience,
}) => {
  const normalizedInitial = SHARE_TARGETS.some((t) => t.id === initialTab)
    ? initialTab
    : 'launcher';
  const [selectedTarget, setSelectedTarget] = useState<AppTab>(normalizedInitial);
  const [copiedMode, setCopiedMode] = useState<'url' | 'invite' | null>(null);
  const [shareFeedback, setShareFeedback] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedTarget(
        SHARE_TARGETS.some((t) => t.id === initialTab) ? initialTab : 'launcher'
      );
      setCopiedMode(null);
      setShareFeedback('');
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const activeTarget =
    SHARE_TARGETS.find((t) => t.id === selectedTarget) ?? SHARE_TARGETS[0];

  const shareUrl = useMemo(() => {
    const baseUrl =
      typeof window !== 'undefined' &&
      window.location.origin &&
      !window.location.origin.includes('localhost')
        ? window.location.origin
        : PUBLIC_FALLBACK_URL;
    const params = new URLSearchParams();
    params.set('tab', activeTarget.id);
    params.set('intro', '1');
    return `${baseUrl}/?${params.toString()}`;
  }, [activeTarget.id]);

  const inviteText = `${activeTarget.headline}\n${activeTarget.summary}\n\nOpen AMA_G AI free here: ${shareUrl}`;

  if (!isOpen) return null;

  const copyText = async (text: string, mode: 'url' | 'invite') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      setShareFeedback(
        mode === 'url'
          ? 'Share link copied to clipboard.'
          : 'Full project invitation and link copied.'
      );
      window.setTimeout(() => setCopiedMode(null), 2400);
    } catch {
      setShareFeedback('Select and copy the link shown above.');
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: activeTarget.headline,
          text: activeTarget.summary,
          url: shareUrl,
        });
        setShareFeedback('Shared via your device share sheet.');
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await copyText(inviteText, 'invite');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div
        className="glass-obsidian animate-modal-enter rounded-3xl max-w-2xl w-full overflow-hidden border border-zinc-700/70"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-6 border-b border-zinc-800/90">
          <div className="space-y-1">
            <p className="text-xs font-medium text-zinc-400">
              Share AMA_G AI Project
            </p>
            <h2 id="share-modal-title" className="text-xl font-bold text-white">
              Share an Interactive Project Link
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Anyone opening this link gets an interactive walkthrough explaining AMA_G AI and free installation options.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="w-10 h-10 rounded-xl border border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[78vh] overflow-y-auto">
          {/* Destination Picker */}
          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-zinc-300 block">
              1. Choose what recipients open first
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SHARE_TARGETS.map((target) => {
                const selected = target.id === activeTarget.id;
                return (
                  <button
                    key={target.id}
                    type="button"
                    onClick={() => setSelectedTarget(target.id)}
                    className={`text-left rounded-xl border px-3.5 py-3 transition cursor-pointer min-h-[44px] ${
                      selected
                        ? 'border-zinc-300 bg-zinc-100/10 text-white'
                        : 'border-zinc-800 bg-black/40 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                    }`}
                  >
                    <p className="text-xs sm:text-sm font-semibold">{target.label}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Link Preview Card */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-zinc-300">
                2. Link preview recipients will see
              </span>
              <button
                type="button"
                onClick={() => {
                  onPreviewSharedExperience(activeTarget.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Preview Shared View
              </button>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-black/60 overflow-hidden grid sm:grid-cols-12">
              <div className="sm:col-span-4 bg-zinc-950 min-h-[120px]">
                <img
                  src="/src/assets/images/amag_studio_backdrop_1797459951235.jpg"
                  alt="AMA_G AI link preview banner"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-85"
                />
              </div>
              <div className="sm:col-span-8 p-4 space-y-2">
                <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">AMA_G AI · Free Multi-Device PWA</span>
                </div>
                <h3 className="text-sm font-bold text-white leading-snug">
                  {activeTarget.headline}
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {activeTarget.summary}
                </p>
              </div>
            </div>
          </div>

          {/* Copyable Link Box */}
          <div className="space-y-2">
            <label htmlFor="ama-share-url" className="text-xs font-semibold text-zinc-300 block">
              3. Copy or send link
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="ama-share-url"
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 rounded-xl border border-zinc-700 bg-black/70 px-3.5 py-2.5 text-xs font-mono-tabular text-zinc-200 focus:outline-none focus:border-zinc-400 min-h-[44px]"
              />
              <button
                type="button"
                onClick={() => void copyText(shareUrl, 'url')}
                className="silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedMode === 'url' ? (
                  <>
                    <Check className="w-4 h-4" />
                    Copied Link
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy Link
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Actions Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-800/80">
            <button
              type="button"
              onClick={() => void copyText(inviteText, 'invite')}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-200 hover:bg-zinc-800 transition min-h-[44px] cursor-pointer"
            >
              {copiedMode === 'invite' ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Sparkles className="w-4 h-4 text-zinc-300" />
              )}
              Copy Link + Project Summary
            </button>

            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-600 bg-zinc-800/80 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-zinc-700 transition min-h-[44px] cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Share via Device
            </button>
          </div>

          {shareFeedback && (
            <p className="text-xs text-emerald-300">{shareFeedback}</p>
          )}
        </div>
      </div>
    </div>
  );
};
