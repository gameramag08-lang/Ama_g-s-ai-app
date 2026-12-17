import React from 'react';
import {Loader2, Play, Square, Volume2, VolumeX, X} from 'lucide-react';
import {
  AI_VOICE_OPTIONS,
  type AINarratorVoice,
  type NarratorEngine,
  useNarrator,
} from '../context/NarratorContext';
import type {AppTab} from '../types/ama';

export const NarratorSpeakerButton: React.FC = () => {
  const {prefs, isSpeaking, isLoadingAudio, controlsOpen, setControlsOpen} =
    useNarrator();

  const mutedOrOff = !prefs.enabled || prefs.muted;

  return (
    <button
      type="button"
      onClick={() => setControlsOpen(!controlsOpen)}
      aria-label="AI Narrator Controls"
      title="AI Narrator & Voice Controls"
      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer ${
        isSpeaking || isLoadingAudio
          ? 'border-zinc-300 bg-zinc-100 text-zinc-950 font-semibold'
          : prefs.enabled && !prefs.muted
            ? 'border-zinc-600 bg-zinc-800/90 text-white'
            : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:text-white hover:bg-zinc-800'
      }`}
    >
      {isLoadingAudio ? (
        <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
      ) : mutedOrOff ? (
        <VolumeX className="w-4 h-4 shrink-0" />
      ) : (
        <Volume2 className="w-4 h-4 shrink-0" />
      )}
      <span className="hidden md:inline">
        {isLoadingAudio
          ? 'Preparing'
          : isSpeaking
            ? 'Speaking'
            : prefs.enabled
              ? 'Narrator On'
              : 'Narrator'}
      </span>
    </button>
  );
};

export const NarratorCaptionPanel: React.FC<{activeTab: AppTab}> = ({activeTab}) => {
  const {
    prefs,
    voices,
    speechSupported,
    isLoadingAudio,
    isSpeaking,
    currentCaption,
    currentTitle,
    statusNote,
    controlsOpen,
    setControlsOpen,
    updatePrefs,
    loadBrowserVoices,
    stop,
    explainSection,
  } = useNarrator();

  if (!controlsOpen) return null;

  return (
    <aside
      aria-label="AI Narrator Panel"
      className="fixed bottom-20 md:bottom-6 right-4 z-40 w-[calc(100vw-2rem)] max-w-md glass-obsidian animate-modal-enter rounded-2xl border border-zinc-700/80 p-5 space-y-4 shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-zinc-400">AMA_G AI Narrator</p>
          <h3 className="text-sm font-bold text-white">
            {currentTitle || 'Voice Guide & Written Captions'}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setControlsOpen(false)}
          aria-label="Hide narrator panel"
          className="w-8 h-8 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Written Captions / Instructions */}
      <div className="rounded-xl border border-zinc-800 bg-black/60 p-3.5 text-xs text-zinc-200 leading-relaxed min-h-[68px] space-y-1.5">
        {currentCaption ? (
          <p>{currentCaption}</p>
        ) : (
          <p className="text-zinc-400">
            Narration never starts automatically without your permission. Press &ldquo;Explain This Screen&rdquo; or enable the narrator whenever you want voice guidance.
          </p>
        )}
        {statusNote && <p className="text-[11px] text-zinc-400">{statusNote}</p>}
      </div>

      {/* Playback & Enable Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => explainSection(activeTab)}
          disabled={isLoadingAudio}
          className="silver-cta inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold min-h-[40px] cursor-pointer disabled:opacity-60"
        >
          {isLoadingAudio ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3.5 h-3.5" />
          )}
          Explain This Screen
        </button>

        {(isSpeaking || isLoadingAudio) && (
          <button
            type="button"
            onClick={stop}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
          >
            <Square className="w-3.5 h-3.5" />
            Stop
          </button>
        )}

        <button
          type="button"
          onClick={() => updatePrefs({enabled: !prefs.enabled})}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
        >
          {prefs.enabled ? 'Disable Narrator' : 'Enable Narrator'}
        </button>

        <button
          type="button"
          onClick={() => updatePrefs({muted: !prefs.muted})}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
        >
          {prefs.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          {prefs.muted ? 'Unmute' : 'Mute'}
        </button>
      </div>

      {/* Engine, Voice, Volume & Speed */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-800/80 text-xs">
        <div className="space-y-1">
          <div className="flex justify-between text-zinc-400">
            <span>Volume</span>
            <span className="font-mono-tabular text-zinc-200">
              {Math.round(prefs.volume * 100)}%
            </span>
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

        <div className="space-y-1">
          <label className="block text-zinc-400">Narration Speed</label>
          <select
            value={prefs.rate}
            onChange={(e) => updatePrefs({rate: Number(e.target.value)})}
            className="w-full rounded-lg border border-zinc-700 bg-black/70 px-2.5 py-1.5 text-xs text-white"
          >
            <option value={0.8}>0.8x · Slower</option>
            <option value={1.0}>1.0x · Normal</option>
            <option value={1.2}>1.2x · Brisk</option>
            <option value={1.4}>1.4x · Fast</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-zinc-400">Narrator Engine</label>
          <select
            value={prefs.engine}
            onChange={(e) => updatePrefs({engine: e.target.value as NarratorEngine})}
            className="w-full rounded-lg border border-zinc-700 bg-black/70 px-2.5 py-1.5 text-xs text-white"
          >
            <option value="ai">AI Studio Voice (Recommended)</option>
            <option value="captions">Written Captions Only</option>
            <option value="browser" disabled={!speechSupported}>
              Device Browser Voice (Offline)
            </option>
          </select>
        </div>

        {prefs.engine === 'ai' ? (
          <div className="space-y-1">
            <label className="block text-zinc-400">AI Voice</label>
            <select
              value={prefs.aiVoice}
              onChange={(e) =>
                updatePrefs({aiVoice: e.target.value as AINarratorVoice})
              }
              className="w-full rounded-lg border border-zinc-700 bg-black/70 px-2.5 py-1.5 text-xs text-white"
            >
              {AI_VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} · {v.tone}
                </option>
              ))}
            </select>
          </div>
        ) : prefs.engine === 'browser' ? (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="block text-zinc-400">Device Voice</label>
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
              className="w-full rounded-lg border border-zinc-700 bg-black/70 px-2.5 py-1.5 text-xs text-white disabled:opacity-50"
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
          <div className="space-y-1 flex items-end">
            <p className="text-[11px] text-zinc-400 pb-1">
              Silent visual captions active.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};
