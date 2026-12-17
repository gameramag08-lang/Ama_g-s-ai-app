import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {auth} from '../lib/firebase';
import type {AppTab} from '../types/ama';

export type NarratorEngine = 'ai' | 'captions' | 'browser';
export type AINarratorVoice = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';

export const AI_VOICE_OPTIONS: {id: AINarratorVoice; label: string; tone: string}[] = [
  {id: 'Kore', label: 'Kore', tone: 'Warm & Clear Educator'},
  {id: 'Zephyr', label: 'Zephyr', tone: 'Calm & Gentle Guide'},
  {id: 'Puck', label: 'Puck', tone: 'Bright & Encouraging'},
  {id: 'Charon', label: 'Charon', tone: 'Deep & Steady'},
  {id: 'Fenrir', label: 'Fenrir', tone: 'Strong & Crisp'},
];

export interface NarratorPreferences {
  enabled: boolean;
  muted: boolean;
  volume: number;
  rate: number;
  engine: NarratorEngine;
  aiVoice: AINarratorVoice;
  voiceURI: string;
}

export interface NarratorOption {
  voiceURI: string;
  name: string;
  lang: string;
}

interface NarratorContextValue {
  prefs: NarratorPreferences;
  voices: NarratorOption[];
  speechSupported: boolean;
  isLoadingAudio: boolean;
  isSpeaking: boolean;
  currentCaption: string;
  currentTitle: string;
  statusNote: string;
  controlsOpen: boolean;
  setControlsOpen: (open: boolean) => void;
  updatePrefs: (patch: Partial<NarratorPreferences>) => void;
  loadBrowserVoices: () => void;
  speak: (
    text: string,
    title?: string,
    forceAllow?: boolean,
    presetId?: string
  ) => void;
  stop: () => void;
  explainSection: (tab: AppTab) => void;
}

const STORAGE_KEY = 'amag_narrator_prefs_v2';

const DEFAULT_PREFS: NarratorPreferences = {
  enabled: false, // Never starts automatically without explicit user permission
  muted: false,
  volume: 0.9,
  rate: 1.0,
  engine: 'ai',
  aiVoice: 'Kore',
  voiceURI: '',
};

const SECTION_SCRIPTS: Record<AppTab, {title: string; text: string}> = {
  launcher: {
    title: 'Workspace Hub Guide',
    text: 'Welcome to the AMA_G AI Workspace Hub. Scroll sideways across the workflow cards or scroll down to choose what you would like to do: scan paper marks, build an Excel gradebook, generate a test paper, scan a lesson plan layout, open the AMA_G AI Assistant, or view Early Access.',
  },
  companion: {
    title: 'AMA_G AI Assistant Guide',
    text: 'Welcome to AMA_G AI Assistant, your personal intelligent teaching companion. Switch between AI Chat, Voice to Chat, and Live Back-and-Forth Talking, ask the Teaching Coach for classroom support, or launch the guided tour.',
  },
  dashboard: {
    title: 'Teacher Dashboard Guide',
    text: 'This is your Teacher Dashboard. Create or select a classroom, add learner names and student codes, and reopen any saved mark sheet, Excel workbook, or generated test.',
  },
  scanner: {
    title: 'Marks Scanner Guide',
    text: 'In the Optical Marks Scanner, click Live Camera to photograph a paper mark sheet, or choose Upload to select a photo. Then press Scan and Extract Marks with AI to verify scores and send them straight to Excel.',
  },
  excel: {
    title: 'Excel Gradebook Guide',
    text: 'In the Dynamic Excel Generator, review or type learner scores in the live spreadsheet table. Percentages, grades, and class averages calculate automatically, and you can export multi-sheet Excel files or PDF reports offline.',
  },
  tests: {
    title: 'Test Generator Guide',
    text: 'In the Test and Rubric Generator, enter your subject, grade level, topic, and question counts. AMA_G AI creates a balanced exam with an answer key and lets you download separate Student and Teacher Key PDFs.',
  },
  assistant: {
    title: 'Lesson Plan & AI Tools Guide',
    text: 'Inside AMA_G AI Teaching Tools, you can switch to the Smart Lesson Plan Photo Scanner to photograph or upload an existing printed, handwritten, PDF, or Word lesson plan. AMA_G AI preserves the exact tables, headings, and layout while letting you edit or generate a new lesson in the same format.',
  },
  roadmap: {
    title: 'Early Access & Roadmap Guide',
    text: 'Welcome to the AMA_G AI Early Access Programme. Read release updates, share feedback or report a problem, review future pricing plans, and preview upcoming features.',
  },
  install: {
    title: 'Device Installation Guide',
    text: 'On the Download AMA_G AI page, you can install AMA_G AI directly as a standalone app on Windows PC, Android, iPhone, or iPad completely free with no card or store account needed.',
  },
  about: {
    title: 'About the Creator',
    text: 'Meet Lucas Amagola, the young student from Walvis Bay, Namibia, associated with K.S.S., who created AMA_G AI to make teaching easier and reduce administrative workload.',
  },
  settings: {
    title: 'Workspace Settings Guide',
    text: 'In Settings, you can replay the first-time welcome introduction, customize the AI Narrator voice, speed, and volume, toggle motivational coach check-ins, or view creator details.',
  },
};

const NarratorContext = createContext<NarratorContextValue | null>(null);

function loadSavedPrefs(): NarratorPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<NarratorPreferences>;
    const validEngine: NarratorEngine =
      parsed.engine === 'ai' || parsed.engine === 'captions' || parsed.engine === 'browser'
        ? parsed.engine
        : 'ai';
    const validAiVoice: AINarratorVoice = AI_VOICE_OPTIONS.some(
      (v) => v.id === parsed.aiVoice
    )
      ? (parsed.aiVoice as AINarratorVoice)
      : 'Kore';

    return {
      enabled: Boolean(parsed.enabled),
      muted: Boolean(parsed.muted),
      volume:
        typeof parsed.volume === 'number' && parsed.volume >= 0 && parsed.volume <= 1
          ? parsed.volume
          : 0.9,
      rate:
        typeof parsed.rate === 'number' && parsed.rate >= 0.6 && parsed.rate <= 1.8
          ? parsed.rate
          : 1.0,
      engine: validEngine,
      aiVoice: validAiVoice,
      voiceURI: typeof parsed.voiceURI === 'string' ? parsed.voiceURI : '',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function splitIntoSafeChunks(text: string, maxLen = 140): string[] {
  const sentences = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean);
  const chunks: string[] = [];
  for (const s of sentences) {
    if (s.length <= maxLen) {
      chunks.push(s);
    } else {
      const words = s.split(' ');
      let current = '';
      for (const w of words) {
        if ((current + ' ' + w).trim().length > maxLen && current) {
          chunks.push(current.trim());
          current = w;
        } else {
          current = `${current} ${w}`.trim();
        }
      }
      if (current) chunks.push(current.trim());
    }
  }
  return chunks.length > 0 ? chunks : [text.slice(0, maxLen)];
}

function base64WavToObjectUrl(base64: string): string {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], {type: 'audio/wav'});
  return URL.createObjectURL(blob);
}

export const NarratorProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [prefs, setPrefs] = useState<NarratorPreferences>(loadSavedPrefs);
  const prefsRef = useRef<NarratorPreferences>(prefs);
  prefsRef.current = prefs;

  const [voices, setVoices] = useState<NarratorOption[]>([]);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentCaption, setCurrentCaption] = useState('');
  const [currentTitle, setCurrentTitle] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [controlsOpen, setControlsOpen] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wavUrlCacheRef = useRef<Map<string, string>>(new Map());
  const sessionTokenRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const browserTimerRef = useRef<number | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const browserUsedRef = useRef(false);

  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined';

  // Clean up audio object URLs and timers only on full provider teardown
  useEffect(() => {
    const cache = wavUrlCacheRef.current;
    return () => {
      sessionTokenRef.current += 1;
      abortRef.current?.abort();
      if (browserTimerRef.current !== null) {
        window.clearTimeout(browserTimerRef.current);
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      for (const url of cache.values()) {
        URL.revokeObjectURL(url);
      }
      cache.clear();
    };
  }, []);

  const stop = useCallback(() => {
    sessionTokenRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;

    if (browserTimerRef.current !== null) {
      window.clearTimeout(browserTimerRef.current);
      browserTimerRef.current = null;
    }

    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // Ignore audio reset failures
      }
    }

    if (browserUsedRef.current && speechSupported) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // Ignore Web Speech cancel failures
      }
    }

    activeUtteranceRef.current = null;
    setIsLoadingAudio(false);
    setIsSpeaking(false);
  }, [speechSupported]);

  const loadBrowserVoices = useCallback(() => {
    if (!speechSupported) return;
    try {
      const seen = new Set<string>();
      const list: NarratorOption[] = [];
      for (const v of window.speechSynthesis.getVoices()) {
        if (!seen.has(v.voiceURI)) {
          seen.add(v.voiceURI);
          list.push({
            voiceURI: v.voiceURI,
            name: v.name,
            lang: v.lang,
          });
        }
      }
      setVoices(list);
    } catch {
      setVoices([]);
    }
  }, [speechSupported]);

  const updatePrefs = useCallback(
    (patch: Partial<NarratorPreferences>) => {
      const next: NarratorPreferences = {...prefsRef.current, ...patch};
      prefsRef.current = next;
      setPrefs(next);

      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }

      if (audioRef.current) {
        try {
          audioRef.current.volume = next.volume;
          audioRef.current.playbackRate = next.rate;
        } catch {
          // Ignore live audio property errors
        }
      }

      if (!next.enabled || next.muted || next.engine === 'captions') {
        stop();
      }
    },
    [stop]
  );

  const playWithHtmlAudio = useCallback(
    (objectUrl: string, token: number, activePrefs: NarratorPreferences) => {
      if (sessionTokenRef.current !== token) return;
      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const audio = audioRef.current;
      audio.onplay = null;
      audio.onended = null;
      audio.onerror = null;

      audio.src = objectUrl;
      audio.volume = activePrefs.volume;
      audio.playbackRate = activePrefs.rate;

      audio.onplay = () => {
        if (sessionTokenRef.current === token) {
          setIsLoadingAudio(false);
          setIsSpeaking(true);
          setStatusNote('');
        }
      };
      audio.onended = () => {
        if (sessionTokenRef.current === token) {
          setIsSpeaking(false);
        }
      };
      audio.onerror = () => {
        if (sessionTokenRef.current === token) {
          setIsLoadingAudio(false);
          setIsSpeaking(false);
          setStatusNote('Audio playback blocked by device — written captions remain active.');
        }
      };

      void audio.play().catch(() => {
        if (sessionTokenRef.current === token) {
          setIsLoadingAudio(false);
          setIsSpeaking(false);
          setStatusNote('Click Play again to allow audio playback in your browser.');
        }
      });
    },
    []
  );

  const speakWithSafeBrowserTts = useCallback(
    (text: string, token: number, activePrefs: NarratorPreferences) => {
      if (!speechSupported) {
        setStatusNote('Device browser speech is unavailable — written captions remain active.');
        return;
      }
      browserUsedRef.current = true;
      const chunks = splitIntoSafeChunks(text, 140);

      const speakChunk = (index: number) => {
        if (sessionTokenRef.current !== token) return;
        if (index >= chunks.length) {
          activeUtteranceRef.current = null;
          setIsSpeaking(false);
          return;
        }
        try {
          const utterance = new SpeechSynthesisUtterance(chunks[index]);
          utterance.volume = activePrefs.volume;
          utterance.rate = activePrefs.rate;
          if (activePrefs.voiceURI) {
            const match = window.speechSynthesis
              .getVoices()
              .find((v) => v.voiceURI === activePrefs.voiceURI);
            if (match) utterance.voice = match;
          }
          utterance.onstart = () => {
            if (sessionTokenRef.current === token) {
              setIsSpeaking(true);
              setStatusNote('');
            }
          };
          utterance.onend = () => {
            if (sessionTokenRef.current === token) {
              browserTimerRef.current = window.setTimeout(() => speakChunk(index + 1), 30);
            }
          };
          utterance.onerror = () => {
            if (sessionTokenRef.current === token) {
              activeUtteranceRef.current = null;
              setIsSpeaking(false);
            }
          };
          activeUtteranceRef.current = utterance;
          window.speechSynthesis.speak(utterance);
        } catch {
          activeUtteranceRef.current = null;
          setIsSpeaking(false);
        }
      };

      const needsCancel =
        window.speechSynthesis.speaking || window.speechSynthesis.pending;
      if (needsCancel) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore cancel error
        }
        browserTimerRef.current = window.setTimeout(() => speakChunk(0), 90);
      } else {
        speakChunk(0);
      }
    },
    [speechSupported]
  );

  const speak = useCallback(
    (
      text: string,
      title = 'AMA_G AI Narrator',
      forceAllow = false,
      presetId?: string
    ) => {
      const clean = text.trim();
      if (!clean) return;

      // Written captions & instructions always appear immediately
      setCurrentTitle(title);
      setCurrentCaption(clean);
      setStatusNote('');

      let activePrefs = prefsRef.current;
      if (!forceAllow && !activePrefs.enabled) {
        return;
      }

      if (forceAllow && (!activePrefs.enabled || activePrefs.muted)) {
        activePrefs = {
          ...activePrefs,
          enabled: true,
          muted: false,
        };
        prefsRef.current = activePrefs;
        setPrefs(activePrefs);
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(activePrefs));
        } catch {
          // Ignore storage errors
        }
      }

      if (
        activePrefs.muted ||
        activePrefs.volume === 0 ||
        activePrefs.engine === 'captions'
      ) {
        stop();
        return;
      }

      // Reset any active playback cleanly before starting the new narration
      stop();
      const token = sessionTokenRef.current;

      if (activePrefs.engine === 'browser') {
        speakWithSafeBrowserTts(clean, token, activePrefs);
        return;
      }

      // Default engine: Crash-free Gemini AI Voice via HTML5 Audio
      const cacheKey = `${presetId || clean.slice(0, 180)}:${activePrefs.aiVoice}`;
      const cachedUrl = wavUrlCacheRef.current.get(cacheKey);
      if (cachedUrl) {
        playWithHtmlAudio(cachedUrl, token, activePrefs);
        return;
      }

      setIsLoadingAudio(true);
      const controller = new AbortController();
      abortRef.current = controller;

      void (async () => {
        try {
          let res: Response;
          if (presetId) {
            res = await fetch('/api/ai/narrate-preset', {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({
                presetId,
                voice: activePrefs.aiVoice,
              }),
              signal: controller.signal,
            });
          } else {
            const currentUser = auth.currentUser;
            if (!currentUser) {
              if (sessionTokenRef.current === token) {
                setIsLoadingAudio(false);
                setStatusNote('Written caption ready. Sign in for custom AI voice narration.');
              }
              return;
            }
            const idToken = await currentUser.getIdToken();
            res = await fetch('/api/ai/narrate', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({
                text: clean.slice(0, 1000),
                voice: activePrefs.aiVoice,
              }),
              signal: controller.signal,
            });
          }

          if (sessionTokenRef.current !== token) return;

          if (!res.ok) {
            const errData = (await res.json().catch(() => ({}))) as {error?: string};
            setIsLoadingAudio(false);
            setStatusNote(
              errData.error ||
                'Voice audio unavailable right now — written captions remain active.'
            );
            return;
          }

          const payload = (await res.json()) as {audioBase64?: string};
          if (!payload.audioBase64 || sessionTokenRef.current !== token) {
            setIsLoadingAudio(false);
            return;
          }

          const objectUrl = base64WavToObjectUrl(payload.audioBase64);
          if (wavUrlCacheRef.current.size >= 32) {
            const oldestKey = wavUrlCacheRef.current.keys().next().value;
            if (oldestKey) {
              const oldUrl = wavUrlCacheRef.current.get(oldestKey);
              if (oldUrl) URL.revokeObjectURL(oldUrl);
              wavUrlCacheRef.current.delete(oldestKey);
            }
          }
          wavUrlCacheRef.current.set(cacheKey, objectUrl);
          playWithHtmlAudio(objectUrl, token, activePrefs);
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          if (sessionTokenRef.current === token) {
            setIsLoadingAudio(false);
            setStatusNote('Offline or network busy — written captions remain active.');
          }
        }
      })();
    },
    [playWithHtmlAudio, speakWithSafeBrowserTts, stop]
  );

  const explainSection = useCallback(
    (tab: AppTab) => {
      const script = SECTION_SCRIPTS[tab] || SECTION_SCRIPTS.launcher;
      setControlsOpen(true);
      speak(script.text, script.title, true, tab);
    },
    [speak]
  );

  return (
    <NarratorContext.Provider
      value={{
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
        speak,
        stop,
        explainSection,
      }}
    >
      {children}
    </NarratorContext.Provider>
  );
};

export function useNarrator() {
  const ctx = useContext(NarratorContext);
  if (!ctx) {
    throw new Error('useNarrator must be used within NarratorProvider');
  }
  return ctx;
}
