import React, {useEffect} from 'react';
import {ChevronLeft, ChevronRight, Compass, Volume2, X} from 'lucide-react';
import type {AppTab, AssistantFocusMode, TestFocusMode, TourStep} from '../types/ama';
import {useNarrator} from '../context/NarratorContext';

interface GuidedTourOverlayProps {
  steps: TourStep[];
  currentIndex: number;
  isOpen: boolean;
  onStepChange: (nextIndex: number) => void;
  onNavigateTab: (
    tab: AppTab,
    options?: {testFocus?: TestFocusMode; assistantFocus?: AssistantFocusMode}
  ) => void;
  onClose: () => void;
}

export const GuidedTourOverlay: React.FC<GuidedTourOverlayProps> = ({
  steps,
  currentIndex,
  isOpen,
  onStepChange,
  onNavigateTab,
  onClose,
}) => {
  const {speak, prefs} = useNarrator();
  const step = isOpen ? steps[currentIndex] : undefined;

  useEffect(() => {
    if (!isOpen || !step) return;

    onNavigateTab(step.tab, {
      testFocus: step.testFocus,
      assistantFocus: step.assistantFocus,
    });

    let highlightedEl: Element | null = null;
    const timer = window.setTimeout(() => {
      if (step.targetSelector) {
        const el = document.querySelector(step.targetSelector);
        if (el) {
          highlightedEl = el;
          el.classList.add('tour-spotlight-ring');
          el.scrollIntoView({behavior: 'smooth', block: 'center'});
        }
      }
      if (prefs.enabled && !prefs.muted) {
        speak(step.instruction, step.title, false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      if (highlightedEl) {
        highlightedEl.classList.remove('tour-spotlight-ring');
      }
      document
        .querySelectorAll('.tour-spotlight-ring')
        .forEach((node) => node.classList.remove('tour-spotlight-ring'));
    };
  }, [isOpen, step, currentIndex]);

  if (!isOpen || !step) return null;

  const isFirst = currentIndex === 0;
  const isLast = currentIndex >= steps.length - 1;

  return (
    <div
      role="dialog"
      aria-label="AMA_G AI Guided App Tour"
      className="fixed bottom-20 md:bottom-6 right-4 z-50 w-[calc(100vw-2rem)] max-w-md glass-obsidian glass-blue-glow animate-modal-enter rounded-3xl p-5 shadow-2xl space-y-4 border border-sky-400/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5 text-sky-200" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-sky-300">
              Guided App Tour · Step {currentIndex + 1} of {steps.length}
            </p>
            <h3 className="text-sm sm:text-base font-bold text-white">{step.title}</h3>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Guided Tour"
          className="w-8 h-8 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Progress Pills */}
      <div className="flex gap-1.5">
        {steps.map((s, idx) => (
          <div
            key={s.id}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              idx <= currentIndex ? 'bg-sky-400' : 'bg-zinc-800'
            }`}
          />
        ))}
      </div>

      <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">{step.instruction}</p>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => speak(step.instruction, step.title, true)}
            title="Read step aloud"
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 hover:text-white min-h-[36px] cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-sky-300" />
            Read
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-800 bg-black/50 px-3 py-2 text-xs text-zinc-400 hover:text-white min-h-[36px] cursor-pointer"
          >
            Skip
          </button>
        </div>

        <div className="flex items-center gap-2">
          {!isFirst && (
            <button
              type="button"
              onClick={() => onStepChange(currentIndex - 1)}
              className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:text-white min-h-[38px] cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Back
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLast ? onClose() : onStepChange(currentIndex + 1))}
            className="silver-cta inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-semibold min-h-[38px] cursor-pointer"
          >
            <span>{isLast ? 'Finish Tour' : 'Next'}</span>
            {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
