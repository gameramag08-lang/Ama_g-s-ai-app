import React, {useState} from 'react';
import {CheckCircle2, MessageSquareHeart, Volume2, X} from 'lucide-react';
import {useNarrator} from '../context/NarratorContext';

interface ReferralSurveyModalProps {
  isOpen: boolean;
  onSubmit: (data: {
    source: string;
    otherSource?: string;
    opinion?: string;
  }) => Promise<void>;
  onSkip: () => Promise<void>;
}

const REFERRAL_OPTIONS = [
  'TikTok',
  'Facebook',
  'Instagram',
  'WhatsApp',
  'YouTube',
  'Google Search',
  'A friend or colleague',
  'My school',
  'Other',
];

export const ReferralSurveyModal: React.FC<ReferralSurveyModalProps> = ({
  isOpen,
  onSubmit,
  onSkip,
}) => {
  const {speak} = useNarrator();
  const [selectedSource, setSelectedSource] = useState('');
  const [otherText, setOtherText] = useState('');
  const [opinion, setOpinion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSource) {
      setErrorMsg('Please select where you heard about AMA_G AI, or click Skip.');
      return;
    }
    if (selectedSource === 'Other' && !otherText.trim()) {
      setErrorMsg('Please type where you heard about AMA_G AI.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      await onSubmit({
        source: selectedSource,
        otherSource: selectedSource === 'Other' ? otherText.trim() : undefined,
        opinion: opinion.trim() || undefined,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save response right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      await onSkip();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not skip check-in right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="referral-survey-title"
    >
      <form
        onSubmit={handleSubmit}
        className="glass-obsidian animate-modal-enter rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 border border-zinc-700/80 my-auto"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
              <MessageSquareHeart className="w-4 h-4 text-zinc-300" />
              <span>Quick Registration Check-In</span>
            </div>
            <h2 id="referral-survey-title" className="text-xl sm:text-2xl font-bold text-white">
              Where did you hear about AMA_G AI?
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                speak(
                  'Quick registration check-in: Tell us where you heard about AMA_G AI, and optionally share what you think about the app. You can also skip this step anytime.',
                  'Registration Feedback',
                  true,
                  'survey'
                )
              }
              aria-label="Read survey aloud"
              className="w-9 h-9 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleSkip}
              disabled={submitting}
              aria-label="Skip survey"
              className="w-9 h-9 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Source Choice Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {REFERRAL_OPTIONS.map((opt) => {
            const active = selectedSource === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setSelectedSource(opt)}
                className={`rounded-xl border px-3.5 py-2.5 text-left text-xs sm:text-sm font-medium transition min-h-[44px] flex items-center justify-between gap-2 cursor-pointer ${
                  active
                    ? 'border-zinc-200 bg-zinc-100 text-zinc-950 font-semibold'
                    : 'border-zinc-800 bg-black/50 text-zinc-300 hover:border-zinc-600 hover:text-white'
                }`}
              >
                <span>{opt}</span>
                {active && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>

        {selectedSource === 'Other' && (
          <div className="space-y-1.5">
            <label htmlFor="other-referral-input" className="text-xs font-medium text-zinc-300 block">
              Please tell us where you heard about AMA_G AI
            </label>
            <input
              id="other-referral-input"
              type="text"
              maxLength={160}
              value={otherText}
              onChange={(e) => setOtherText(e.target.value)}
              placeholder="Type your answer..."
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
            />
          </div>
        )}

        {/* Optional Feedback Box */}
        <div className="space-y-2 pt-2 border-t border-zinc-800/80">
          <label htmlFor="ama-opinion-box" className="text-sm font-semibold text-white block">
            What do you think about AMA_G AI? We would love to hear your opinion.
          </label>
          <textarea
            id="ama-opinion-box"
            rows={3}
            maxLength={2000}
            value={opinion}
            onChange={(e) => setOpinion(e.target.value)}
            placeholder="Optional: Share your thoughts, feature wishes, or teaching needs..."
            className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
          />
        </div>

        {errorMsg && (
          <p className="text-xs text-red-300">{errorMsg}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={handleSkip}
            disabled={submitting}
            className="rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-300 hover:text-white hover:bg-zinc-800 min-h-[44px] cursor-pointer"
          >
            Skip for Now
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="silver-cta rounded-xl px-6 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </div>
      </form>
    </div>
  );
};
