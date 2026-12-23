import React from 'react';
import {MessageSquareHeart, Moon, Play, RotateCcw, Sparkles, Sun, UserCheck, Volume2, VolumeX} from 'lucide-react';
import {
  AI_VOICE_OPTIONS,
  type AINarratorVoice,
  type NarratorEngine,
  useNarrator,
} from '../context/NarratorContext';
import {useTheme} from '../context/ThemeContext';

interface SettingsViewProps {
  isSignedIn: boolean;
  hasAnsweredSurvey: boolean;
  coachEnabled?: boolean;
  onToggleCoachEnabled?: (enabled: boolean) => void;
  onReplayWelcome: () => void;
  onOpenAboutCreator: () => void;
  onOpenRoadmap?: () => void;
  onOpenSurvey?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  isSignedIn,
  hasAnsweredSurvey,
  coachEnabled = true,
  onToggleCoachEnabled,
  onReplayWelcome,
  onOpenAboutCreator,
  onOpenRoadmap,
  onOpenSurvey,
}) => {
  const {
    prefs,
    voices,
    speechSupported,
    updatePrefs,
    loadBrowserVoices,
    speak,
    stop,
    isSpeaking,
    isLoadingAudio,
  } = useNarrator();
  const {theme, setTheme} = useTheme();

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="glass-obsidian rounded-3xl p-6 sm:p-8 space-y-2">
        <p className="text-xs font-medium text-zinc-400">Personalization &amp; Accessibility</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">AMA_G AI Settings</h1>
        <p className="text-sm text-zinc-400">
          Switch between Day (white) and Night (black) themes, control AI Narrator voice preferences, or replay the welcome introduction.
        </p>
      </div>

      {/* 0. Appearance: Day / Night Theme Changer */}
      <section className="glass-obsidian rounded-2xl p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-white">Appearance — Day &amp; Night Theme</h2>
          <p className="text-xs sm:text-sm text-zinc-400">
            Choose bright white for daytime classrooms or obsidian black for comfortable night work. Your choice saves automatically.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`rounded-2xl border p-4 text-left flex items-center gap-3 transition cursor-pointer min-h-[60px] ${
              theme === 'light'
                ? 'silver-cta border-zinc-900'
                : 'border-zinc-700 bg-zinc-900/70 text-zinc-200 hover:bg-zinc-800'
            }`}
          >
            <Sun className="w-5 h-5 shrink-0" />
            <div>
              <p className="text-sm font-bold leading-tight">Day Mode</p>
              <p className={`text-xs ${theme === 'light' ? 'opacity-80' : 'text-zinc-400'}`}>
                Crisp white screen
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`rounded-2xl border p-4 text-left flex items-center gap-3 transition cursor-pointer min-h-[60px] ${
              theme === 'dark'
                ? 'silver-cta border-white'
                : 'border-zinc-700 bg-zinc-900/70 text-zinc-200 hover:bg-zinc-800'
            }`}
          >
            <Moon className="w-5 h-5 shrink-0" />
            <div>
              <p className="text-sm font-bold leading-tight">Night Mode</p>
              <p className={`text-xs ${theme === 'dark' ? 'opacity-80' : 'text-zinc-400'}`}>
                Obsidian black screen
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* 1. AI Narrator Settings */}
      <section className="glass-obsidian rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-white">AI Narrator &amp; Voice Guidance</h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Narration never starts automatically without your permission. Preferences are saved across sessions.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => updatePrefs({enabled: !prefs.enabled})}
              className={`rounded-xl px-4 py-2 text-xs font-semibold min-h-[40px] cursor-pointer transition ${
                prefs.enabled
                  ? 'silver-cta'
                  : 'border border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              {prefs.enabled ? 'Narrator Enabled' : 'Enable Narrator'}
            </button>
            <button
              type="button"
              onClick={() => updatePrefs({muted: !prefs.muted})}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
            >
              {prefs.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              {prefs.muted ? 'Muted' : 'Mute'}
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-zinc-800/80">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-zinc-400">
              <span>Voice Volume</span>
              <span className="font-mono-tabular text-white">{Math.round(prefs.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={prefs.volume}
              onChange={(e) => updatePrefs({volume: Number(e.target.value)})}
              className="w-full accent-zinc-200 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-zinc-400">Narration Speed</label>
            <select
              value={prefs.rate}
              onChange={(e) => updatePrefs({rate: Number(e.target.value)})}
              className="w-full rounded-xl border border-zinc-700 bg-black/60 px-3 py-2 text-xs text-white"
            >
              <option value={0.75}>0.75x · Careful</option>
              <option value={0.9}>0.9x · Relaxed</option>
              <option value={1.0}>1.0x · Standard</option>
              <option value={1.2}>1.2x · Brisk</option>
              <option value={1.4}>1.4x · Fast</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-zinc-400">Voice Engine</label>
            <select
              value={prefs.engine}
              onChange={(e) => updatePrefs({engine: e.target.value as NarratorEngine})}
              className="w-full rounded-xl border border-zinc-700 bg-black/60 px-3 py-2 text-xs text-white"
            >
              <option value="ai">AI Studio Voice (Safe)</option>
              <option value="captions">Written Captions Only</option>
              <option value="browser" disabled={!speechSupported}>
                Device Browser Voice
              </option>
            </select>
          </div>

          {prefs.engine === 'ai' ? (
            <div className="space-y-1.5">
              <label className="block text-xs text-zinc-400">AI Narrator Voice</label>
              <select
                value={prefs.aiVoice}
                onChange={(e) =>
                  updatePrefs({aiVoice: e.target.value as AINarratorVoice})
                }
                className="w-full rounded-xl border border-zinc-700 bg-black/60 px-3 py-2 text-xs text-white"
              >
                {AI_VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} · {v.tone}
                  </option>
                ))}
              </select>
            </div>
          ) : prefs.engine === 'browser' ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs text-zinc-400">Device Voice</label>
                <button
                  type="button"
                  onClick={loadBrowserVoices}
                  className="text-[11px] text-zinc-300 underline hover:text-white cursor-pointer"
                >
                  Load Voices
                </button>
              </div>
              <select
                value={prefs.voiceURI}
                disabled={!speechSupported || voices.length === 0}
                onChange={(e) => updatePrefs({voiceURI: e.target.value})}
                className="w-full rounded-xl border border-zinc-700 bg-black/60 px-3 py-2 text-xs text-white disabled:opacity-50"
              >
                <option value="">System Default Voice</option>
                {voices.map((v, idx) => (
                  <option key={`${v.voiceURI}-${idx}`} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-xs text-zinc-400">Mode</label>
              <p className="text-xs text-zinc-300 py-2">
                Captions display without audio.
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={isLoadingAudio}
            onClick={() =>
              speak(
                'Hello! This is the AMA_G AI Narrator. I can read instructions, explain how the Marks Scanner, Test Generator, and Smart Lesson Plan Photo Scanner work, and display captions for every step.',
                'Narrator Voice Check',
                true,
                'voice_check'
              )
            }
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 min-h-[42px] cursor-pointer disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5" />
            {isLoadingAudio ? 'Preparing Audio...' : 'Test Narrator Voice'}
          </button>
          {(isSpeaking || isLoadingAudio) && (
            <button
              type="button"
              onClick={stop}
              className="rounded-xl border border-zinc-700 bg-black/60 px-4 py-2.5 text-xs font-medium text-zinc-300 hover:text-white min-h-[42px] cursor-pointer"
            >
              Stop Speaking
            </button>
          )}
        </div>
      </section>

      {/* 2. Welcome Introduction & About Controls */}
      <div className="grid sm:grid-cols-2 gap-6">
        <section className="glass-obsidian rounded-2xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-white font-bold">
              <Sparkles className="w-4 h-4 text-zinc-300" />
              <h2>First-Time Welcome Intro</h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Replay the animated introduction explaining what AMA_G AI does for teachers.
            </p>
          </div>
          <button
            type="button"
            onClick={onReplayWelcome}
            className="silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Replay Welcome Introduction
          </button>
        </section>

        <section className="glass-obsidian rounded-2xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-white font-bold">
              <UserCheck className="w-4 h-4 text-zinc-300" />
              <h2>About the Creator</h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              View Lucas Amagola&rsquo;s creator profile (K.S.S., Walvis Bay, Namibia) and update optional details.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAboutCreator}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-zinc-800 min-h-[44px] cursor-pointer"
          >
            Open &amp; Edit Creator Bio
          </button>
        </section>
      </div>

      {onToggleCoachEnabled && (
        <section className="glass-obsidian glass-blue-glow rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-white">Intelligent Teaching Coach Prompts</h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Show friendly check-in prompts and motivational suggestions in AMA_G AI Assistant and Workspace Hub.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleCoachEnabled(!coachEnabled)}
            className={`rounded-xl px-4 py-2.5 text-xs font-semibold min-h-[40px] cursor-pointer transition ${
              coachEnabled
                ? 'silver-cta'
                : 'border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            {coachEnabled ? 'Motivational Coach On' : 'Motivational Coach Off'}
          </button>
        </section>
      )}

      {onOpenRoadmap && (
        <section className="glass-obsidian rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-white">Upcoming Features, Video &amp; Teacher Suggestions</h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Watch the explainer MP4 video, suggest upcoming features or needed changes, or review planned updates.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenRoadmap}
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 min-h-[42px] cursor-pointer"
          >
            Open Upcoming Features
          </button>
        </section>
      )}

      {isSignedIn && onOpenSurvey && (
        <section className="glass-obsidian rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-white font-bold text-sm">
              <MessageSquareHeart className="w-4 h-4 text-zinc-300" />
              <span>Feedback &amp; Discovery Survey</span>
            </div>
            <p className="text-xs text-zinc-400">
              {hasAnsweredSurvey
                ? 'Thank you for completing the registration feedback check-in.'
                : 'Share how you heard about AMA_G AI and what you think.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSurvey}
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 min-h-[42px] cursor-pointer"
          >
            {hasAnsweredSurvey ? 'Send New Feedback' : 'Answer Survey'}
          </button>
        </section>
      )}
    </div>
  );
};
