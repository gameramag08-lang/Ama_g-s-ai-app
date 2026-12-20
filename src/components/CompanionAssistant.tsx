import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Check,
  Compass,
  Copy,
  Hand,
  HeartHandshake,
  Loader2,
  MessageSquare,
  Mic,
  PhoneOff,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import type {
  AINote,
  AppTab,
  Assessment,
  AssistantFocusMode,
  Classroom,
  CompanionMessage,
  CompanionNavAction,
  Learner,
  TestFocusMode,
} from '../types/ama';
import type {TourDefinition} from '../lib/appTours';
import {useNarrator} from '../context/NarratorContext';
import {PcmVoiceQueue, splitCompletedSentences} from '../lib/voiceAudio';

type CompanionMode = 'chat' | 'voice' | 'live';

interface CompanionAssistantProps {
  userId: string;
  teacherName?: string | null;
  classes: Classroom[];
  learners: Learner[];
  assessments: Assessment[];
  aiNotes: AINote[];
  selectedClassId: string;
  isOnline: boolean;
  coachEnabled: boolean;
  onToggleCoachEnabled: (enabled: boolean) => void;
  getIdToken: () => Promise<string>;
  onNavigateTab: (
    tab: AppTab,
    options?: {
      testFocus?: TestFocusMode;
      assistantFocus?: AssistantFocusMode;
    }
  ) => void;
  onStartTour: (tourId: TourDefinition['id']) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: Event & {error?: string}) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

const SUGGESTED_QUESTIONS: {label: string; prompt: string}[] = [
  {
    label: 'Create Grade 5 Test',
    prompt: 'I need to create a balanced test for my Grade 5 learners. Where should I start?',
  },
  {
    label: 'Scan Marks Sheet',
    prompt: 'How do I scan my learners paper mark sheet and export it to Excel?',
  },
  {
    label: 'Lesson Plan Help',
    prompt: 'Help me prepare a 45-minute interactive lesson plan and keep my school layout.',
  },
  {
    label: 'General Knowledge Chat',
    prompt: 'Let us have a quick everyday chat—tell me something fascinating about music and how sound affects focus.',
  },
  {
    label: 'Classroom Activities',
    prompt: 'Suggest 3 engaging 10-minute classroom activities to boost learner participation.',
  },
  {
    label: 'Tech & Sports Break',
    prompt: 'Explain how modern sports analytics uses AI to improve athlete performance in simple terms.',
  },
];

const COACH_PROMPTS: {
  question: string;
  encouragement: string;
  followUpPrompt: string;
  actionLabel?: string;
  actionTab?: Exclude<AppTab, 'launcher' | 'companion'>;
  tourId?: TourDefinition['id'];
}[] = [
  {
    question: 'Which grade are you teaching today?',
    encouragement:
      'Every grade brings its own energy. Share your subject and grade, and I can help structure questions, pacing, or examples tailored to them.',
    followUpPrompt: 'Today I am teaching Grade ',
  },
  {
    question: 'Are your learners preparing for an upcoming test?',
    encouragement:
      'Focused practice papers and clear memorandums reduce exam stress for both you and your learners.',
    followUpPrompt: 'My learners have an upcoming test soon. Help me build a revision plan and practice test.',
    actionLabel: 'Open AI Test Generator',
    actionTab: 'tests',
    tourId: 'test-tour',
  },
  {
    question: 'Have you completed your lesson plans?',
    encouragement:
      'Even a concise lesson outline keeps your period smooth. You can scan an existing school template to save hours of formatting.',
    followUpPrompt: 'Help me complete and polish my upcoming lesson plans efficiently.',
    actionLabel: 'Open Lesson Plan Creator',
    actionTab: 'assistant',
    tourId: 'lesson-tour',
  },
  {
    question: 'Would you like help preparing revision exercises?',
    encouragement:
      'Short targeted revision worksheets are one of the fastest ways to close topic gaps before formal assessments.',
    followUpPrompt: 'Help me prepare targeted revision exercises and warm-up questions for my class.',
    actionLabel: 'Open Worksheet Mode',
    actionTab: 'tests',
  },
  {
    question: "Would you like me to help you calculate your learners' marks?",
    encouragement:
      'Let AMA_G AI handle percentages, averages, and pass rates so you can spend your energy reviewing learner progress.',
    followUpPrompt: 'Show me the fastest way to scan or calculate my learners marks into Excel.',
    actionLabel: 'Open Smart Mark Calculator',
    actionTab: 'excel',
    tourId: 'excel-tour',
  },
  {
    question: 'Is there a topic your learners are struggling to understand?',
    encouragement:
      'Struggling topics are normal—breaking a concept into concrete steps and visual analogies makes all the difference.',
    followUpPrompt: 'My learners are struggling with a topic. Help me explain it in simpler steps with examples: ',
  },
];

function getHistoryStorageKey(uid: string): string {
  return `amag_companion_history_v1_${uid}`;
}

function makeMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function buildGreetingMessage(teacherName?: string | null): CompanionMessage {
  const firstName = teacherName?.split(' ')[0] || 'Educator';
  return {
    id: makeMessageId(),
    role: 'assistant',
    createdAtIso: new Date().toISOString(),
    source: 'chat',
    text: `Hello ${firstName}! I am AMA_G AI, your intelligent companion. Ask me anything—build exams from your curriculum, prepare lesson plans, organize marks, brainstorm classroom ideas, or chat about music, sports, science, tech, and everyday topics.`,
  };
}

function mapApiAction(raw: {
  navigateToTab?: string;
  testFocus?: string;
  assistantCategory?: string;
  navigationLabel?: string;
  navigationReason?: string;
  tourId?: string;
}): CompanionNavAction | undefined {
  const validTabs: Exclude<AppTab, 'launcher' | 'companion'>[] = [
    'dashboard',
    'scanner',
    'excel',
    'tests',
    'assistant',
    'roadmap',
    'about',
    'settings',
  ];
  if (!raw.navigateToTab || !validTabs.includes(raw.navigateToTab as Exclude<AppTab, 'launcher' | 'companion'>)) {
    return undefined;
  }
  const tab = raw.navigateToTab as Exclude<AppTab, 'launcher' | 'companion'>;
  const defaultLabels: Record<Exclude<AppTab, 'launcher' | 'companion'>, string> = {
    dashboard: 'Open Teacher Dashboard',
    scanner: 'Open Optical Marks Scanner',
    excel: 'Open Smart Mark Calculator',
    tests: 'Open AI Test Generator',
    assistant: 'Open Lesson Plan & AI Tools',
    roadmap: 'Open Upcoming Features & Suggestions',
    about: 'View About the Creator',
    settings: 'Open Settings',
  };

  const action: CompanionNavAction = {
    tab,
    label: raw.navigationLabel?.trim() || defaultLabels[tab],
    reason: raw.navigationReason?.trim() || 'Recommended section for your request.',
  };

  if (tab === 'tests' && (raw.testFocus === 'test' || raw.testFocus === 'memorandum' || raw.testFocus === 'worksheet')) {
    action.testFocus = raw.testFocus;
  }
  if (
    tab === 'assistant' &&
    (raw.assistantCategory === 'lesson' ||
      raw.assistantCategory === 'rubric' ||
      raw.assistantCategory === 'feedback' ||
      raw.assistantCategory === 'analyze')
  ) {
    action.assistantFocus = {
      category: raw.assistantCategory,
      lessonSubTab: raw.assistantCategory === 'lesson' ? 'scanner' : undefined,
    };
  }
  if (raw.tourId && raw.tourId !== 'none') {
    action.tourId = raw.tourId;
  }
  return action;
}

export const CompanionAssistant: React.FC<CompanionAssistantProps> = ({
  userId,
  teacherName,
  classes,
  learners,
  assessments,
  aiNotes,
  selectedClassId,
  isOnline,
  coachEnabled,
  onToggleCoachEnabled,
  getIdToken,
  onNavigateTab,
  onStartTour,
}) => {
  const {prefs, speak} = useNarrator();
  const [mode, setMode] = useState<CompanionMode>('chat');

  // Conversation history
  const [messages, setMessages] = useState<CompanionMessage[]>(() => {
    if (typeof window === 'undefined') return [buildGreetingMessage(teacherName)];
    try {
      const raw = window.localStorage.getItem(getHistoryStorageKey(userId));
      if (raw) {
        const parsed = JSON.parse(raw) as CompanionMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [buildGreetingMessage(teacherName)];
  });

  const [chatInput, setChatInput] = useState('');
  const [sending, setSending] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastFailedPrompt, setLastFailedPrompt] = useState<{
    text: string;
    source: CompanionMessage['source'];
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // Coach state
  const [coachIndex, setCoachIndex] = useState(0);

  // Mode 2 (Voice to Chat) & Mode 3 (Live Back-and-Forth Talking) state
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voicePreviewReady, setVoicePreviewReady] = useState(false);
  const [voiceStatusMsg, setVoiceStatusMsg] = useState('');
  const [micPermissionState, setMicPermissionState] = useState<
    'prompt' | 'granted' | 'denied' | 'unavailable'
  >('prompt');
  const [micLevel, setMicLevel] = useState(0);

  // Mode 3 Live Conversation state
  const [liveSessionActive, setLiveSessionActive] = useState(false);
  const [autoTurnTaking, setAutoTurnTaking] = useState(true);
  const [livePhase, setLivePhase] = useState<
    'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking'
  >('idle');
  const [liveMuted, setLiveMuted] = useState(false);
  const [liveCaptionUser, setLiveCaptionUser] = useState('');
  const [liveCaptionAI, setLiveCaptionAI] = useState(
    'Tap Start Live Conversation for natural hands-free dialogue—you can interrupt and speak anytime.'
  );

  // Audio playback, streaming & capture refs
  const voiceQueueRef = useRef<PcmVoiceQueue | null>(null);
  const liveAudioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const analyserCtxRef = useRef<AudioContext | null>(null);
  const micPollTimerRef = useRef<number | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const speechResultBufferRef = useRef<string>('');
  const liveAbortedRef = useRef<boolean>(false);
  const turnEpochRef = useRef<number>(0);
  const chatAbortRef = useRef<AbortController | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const finishingLiveTurnRef = useRef<boolean>(false);
  const liveSessionActiveRef = useRef(liveSessionActive);
  const autoTurnTakingRef = useRef(autoTurnTaking);
  const liveMutedRef = useRef(liveMuted);
  const modeRef = useRef(mode);

  liveSessionActiveRef.current = liveSessionActive;
  autoTurnTakingRef.current = autoTurnTaking;
  liveMutedRef.current = liveMuted;
  modeRef.current = mode;

  if (!voiceQueueRef.current && typeof window !== 'undefined') {
    voiceQueueRef.current = new PcmVoiceQueue();
  }

  useEffect(() => {
    voiceQueueRef.current?.setVolume(prefs.volume);
    voiceQueueRef.current?.setPlaybackRate(prefs.rate);
  }, [prefs.volume, prefs.rate]);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0] || null,
    [classes, selectedClassId]
  );

  const classroomContext = useMemo(() => {
    const classPart = activeClass
      ? `Active class: ${activeClass.name} (${activeClass.subject}, ${activeClass.gradeLevel}).`
      : 'No class selected yet.';
    return `${classPart} Total classes: ${classes.length}, learners: ${learners.length}, saved tests/sheets: ${assessments.length}, saved AI notes: ${aiNotes.length}. User name: ${teacherName || 'Educator'}.`;
  }, [activeClass, classes.length, learners.length, assessments.length, aiNotes.length, teacherName]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(getHistoryStorageKey(userId), JSON.stringify(messages.slice(-40)));
    } catch {
      // Ignore quota error
    }
  }, [messages, userId]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, sending, streamingMsgId]);

  const cleanupMediaCapture = useCallback(() => {
    if (micPollTimerRef.current !== null) {
      window.clearInterval(micPollTimerRef.current);
      micPollTimerRef.current = null;
    }
    setMicLevel(0);
    if (analyserCtxRef.current && analyserCtxRef.current.state !== 'closed') {
      void analyserCtxRef.current.close().catch(() => {});
    }
    analyserCtxRef.current = null;

    if (speechRecRef.current) {
      try {
        speechRecRef.current.onresult = null;
        speechRecRef.current.onerror = null;
        speechRecRef.current.onend = null;
        speechRecRef.current.abort();
      } catch {
        // Ignore
      }
      speechRecRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const stopLiveAudioPlayback = useCallback(() => {
    turnEpochRef.current += 1;
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    voiceQueueRef.current?.resetForNewTurn();
    if (liveAudioRef.current) {
      try {
        liveAudioRef.current.pause();
        liveAudioRef.current.src = '';
      } catch {
        // Ignore
      }
      liveAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      liveAbortedRef.current = true;
      chatAbortRef.current?.abort();
      cleanupMediaCapture();
      stopLiveAudioPlayback();
      voiceQueueRef.current?.dispose();
    };
  }, [cleanupMediaCapture, stopLiveAudioPlayback]);

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const str = typeof reader.result === 'string' ? reader.result : '';
        resolve(str.split(',')[1] || '');
      };
      reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
      reader.readAsDataURL(blob);
    });

  const transcribeAudioBlob = async (blob: Blob): Promise<string> => {
    const token = await getIdToken();
    const audioBase64 = await blobToBase64(blob);
    const res = await fetch('/api/ai/transcribe-voice', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        audioBase64,
        mimeType: blob.type || 'audio/webm',
      }),
    });
    const rawText = await res.text();
    let data: {transcript?: string; error?: string} = {};
    try {
      data = JSON.parse(rawText);
    } catch {
      throw new Error(`Transcription service returned an unexpected response (${res.status}).`);
    }
    if (!res.ok) {
      throw new Error(data.error || 'Could not transcribe voice input.');
    }
    return (data.transcript || '').trim();
  };

  // Stream a single sentence over /api/ai/narrate-stream into the gapless PCM AudioContext queue
  const streamSentenceSpeech = async (
    sentence: string,
    token: string,
    epoch: number,
    onAudioStart?: () => void
  ): Promise<void> => {
    if (!sentence.trim() || turnEpochRef.current !== epoch || liveAbortedRef.current) return;

    const controller = new AbortController();
    ttsAbortRef.current = controller;

    try {
      const res = await fetch('/api/ai/narrate-stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          text: sentence.slice(0, 1200),
          voice: prefs.aiVoice || 'Kore',
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        throw new Error('Streaming TTS unavailable');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let sseBuf = '';
      let startedNotified = false;

      while (true) {
        if (turnEpochRef.current !== epoch || liveAbortedRef.current) {
          controller.abort();
          return;
        }
        const {done, value} = await reader.read();
        if (done) break;
        sseBuf += decoder.decode(value, {stream: true});
        const events = sseBuf.split('\n\n');
        sseBuf = events.pop() || '';
        for (const ev of events) {
          const line = ev
            .split('\n')
            .find((l) => l.startsWith('data:'));
          if (!line) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;
          try {
            const payload = JSON.parse(payloadStr) as {
              type?: string;
              chunk?: string;
            };
            if (payload.type === 'audio' && payload.chunk) {
              if (!startedNotified) {
                startedNotified = true;
                onAudioStart?.();
              }
              voiceQueueRef.current?.enqueuePcmBase64(payload.chunk);
            }
          } catch {
            // Skip malformed SSE line
          }
        }
      }
    } catch (err) {
      if ((err as {name?: string})?.name === 'AbortError' || turnEpochRef.current !== epoch) {
        return;
      }
      // Graceful fallback to unary WAV endpoint if streaming speech errors
      try {
        const wavRes = await fetch('/api/ai/narrate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            text: sentence.slice(0, 1200),
            voice: prefs.aiVoice || 'Kore',
          }),
          signal: controller.signal,
        });
        if (wavRes.ok) {
          const wavData = (await wavRes.json()) as {audioBase64?: string; mimeType?: string};
          if (wavData.audioBase64 && turnEpochRef.current === epoch && !liveAbortedRef.current) {
            onAudioStart?.();
            const audio = new Audio(`data:${wavData.mimeType || 'audio/wav'};base64,${wavData.audioBase64}`);
            audio.volume = Math.max(0, Math.min(1, prefs.volume));
            audio.playbackRate = Math.max(0.75, Math.min(1.4, prefs.rate));
            liveAudioRef.current = audio;
            await new Promise<void>((resolve) => {
              audio.onended = () => resolve();
              audio.onerror = () => resolve();
              audio.onpause = () => resolve();
              audio.play().catch(() => resolve());
            });
          }
        }
      } catch {
        // Ignore fallback failure so live captions still continue smoothly
      }
    }
  };

  const handleStopGenerating = () => {
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    stopLiveAudioPlayback();
    setSending(false);
    setStreamingMsgId(null);
  };

  const sendMessageToCompanion = async (
    userText: string,
    source: CompanionMessage['source']
  ): Promise<CompanionMessage | null> => {
    const clean = userText.trim();
    if (!clean) return null;
    setErrorMsg('');
    setLastFailedPrompt(null);

    if (source === 'live' || source === 'voice') {
      voiceQueueRef.current?.unlock();
    }

    const userMsg: CompanionMessage = {
      id: makeMessageId(),
      role: 'user',
      text: clean,
      createdAtIso: new Date().toISOString(),
      source,
    };

    const nextHistory = [...messages, userMsg];

    if (!isOnline) {
      const offlineMsg: CompanionMessage = {
        id: makeMessageId(),
        role: 'assistant',
        text: 'You appear to be offline right now. Your Smart Mark Calculator and saved documents still work offline, and live AI responses will resume once you reconnect.',
        createdAtIso: new Date().toISOString(),
        source,
      };
      setMessages([...nextHistory, offlineMsg]);
      return offlineMsg;
    }

    const assistantMsgId = makeMessageId();
    const initialAssistantMsg: CompanionMessage = {
      id: assistantMsgId,
      role: 'assistant',
      text: '',
      createdAtIso: new Date().toISOString(),
      source,
    };

    setMessages([...nextHistory, initialAssistantMsg]);
    setSending(true);
    setStreamingMsgId(assistantMsgId);

    const chatAbort = new AbortController();
    chatAbortRef.current = chatAbort;

    const shouldStreamVoice =
      (source === 'live' && !liveMutedRef.current) ||
      (source === 'voice' && prefs.enabled && !prefs.muted);

    let speechEpoch = turnEpochRef.current;
    if (shouldStreamVoice) {
      stopLiveAudioPlayback();
      speechEpoch = turnEpochRef.current;
      voiceQueueRef.current?.resetForNewTurn();
    }

    let sentenceBuffer = '';
    const ttsQueue: string[] = [];
    let ttsWorkerPromise: Promise<void> | null = null;
    let audioStarted = false;

    const enqueueSpeechSegment = (segment: string, token: string) => {
      const trimmed = segment.trim();
      if (!trimmed || !shouldStreamVoice || turnEpochRef.current !== speechEpoch || liveAbortedRef.current) {
        return;
      }
      ttsQueue.push(trimmed);
      if (!ttsWorkerPromise) {
        ttsWorkerPromise = (async () => {
          while (ttsQueue.length > 0) {
            if (turnEpochRef.current !== speechEpoch || liveAbortedRef.current) {
              ttsQueue.length = 0;
              break;
            }
            const nextSentence = ttsQueue.shift()!;
            await streamSentenceSpeech(nextSentence, token, speechEpoch, () => {
              if (!audioStarted) {
                audioStarted = true;
                if (source === 'live' && !liveAbortedRef.current) {
                  setLivePhase('speaking');
                }
              }
            });
          }
        })();
      }
    };

    try {
      const token = await getIdToken();
      const apiMode =
        source === 'voice'
          ? 'voice'
          : source === 'live'
            ? 'live'
            : source === 'coach'
              ? 'coach'
              : 'chat';

      const res = await fetch('/api/ai/companion-chat-stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: apiMode,
          classroomContext,
          messages: nextHistory.slice(-20).map((m) => ({role: m.role, text: m.text})),
        }),
        signal: chatAbort.signal,
      });

      if (!res.ok || !res.body) {
        // Fallback to unary endpoint if streaming unavailable
        const fallbackRes = await fetch('/api/ai/companion-chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            mode: apiMode,
            classroomContext,
            messages: nextHistory.slice(-20).map((m) => ({role: m.role, text: m.text})),
          }),
          signal: chatAbort.signal,
        });
        const fallbackText = await fallbackRes.text();
        let fallbackData: {
          reply?: string;
          error?: string;
          navigateToTab?: string;
          testFocus?: string;
          assistantCategory?: string;
          navigationLabel?: string;
          navigationReason?: string;
          tourId?: string;
        } = {};
        try {
          fallbackData = JSON.parse(fallbackText);
        } catch {
          throw new Error(`AMA_G AI Assistant returned an unexpected response (${fallbackRes.status}).`);
        }
        if (!fallbackRes.ok) {
          throw new Error(fallbackData.error || 'AMA_G AI Assistant could not reply right now.');
        }
        const navAction = mapApiAction(fallbackData);
        const finalMsg: CompanionMessage = {
          ...initialAssistantMsg,
          text: fallbackData.reply || 'How else can I assist you today?',
          navigationAction: navAction,
        };
        setMessages((prev) => prev.map((m) => (m.id === assistantMsgId ? finalMsg : m)));
        if (source === 'live') setLiveCaptionAI(finalMsg.text);
        if (shouldStreamVoice) {
          enqueueSpeechSegment(finalMsg.text, token);
          await ttsWorkerPromise;
          await voiceQueueRef.current?.waitUntilDrained();
        }
        return finalMsg;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = '';
      let accumulatedText = '';
      let finalReplyText = '';
      let finalAction: CompanionNavAction | undefined;

      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, {stream: true});
        const blocks = sseBuffer.split('\n\n');
        sseBuffer = blocks.pop() || '';

        for (const block of blocks) {
          const line = block
            .split('\n')
            .find((l) => l.startsWith('data:'));
          if (!line) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          let eventData: {
            type?: 'delta' | 'done' | 'error';
            text?: string;
            reply?: string;
            error?: string;
            navigationAction?: {
              tab?: string;
              label?: string;
              reason?: string;
              testFocus?: string;
              assistantFocus?: {category?: string};
              tourId?: string;
            } | null;
          };
          try {
            eventData = JSON.parse(jsonStr);
          } catch {
            continue;
          }

          if (eventData.type === 'error') {
            throw new Error(eventData.error || 'Connection interrupted during response.');
          }

          if (eventData.type === 'delta' && eventData.text) {
            accumulatedText += eventData.text;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? {...m, text: accumulatedText} : m))
            );
            if (source === 'live') {
              setLiveCaptionAI(accumulatedText);
            }
            if (shouldStreamVoice) {
              sentenceBuffer += eventData.text;
              const {sentences, remainder} = splitCompletedSentences(sentenceBuffer);
              sentenceBuffer = remainder;
              for (const s of sentences) {
                enqueueSpeechSegment(s, token);
              }
            }
          }

          if (eventData.type === 'done') {
            finalReplyText = (eventData.reply || accumulatedText).trim();
            if (eventData.navigationAction?.tab) {
              finalAction = mapApiAction({
                navigateToTab: eventData.navigationAction.tab,
                testFocus: eventData.navigationAction.testFocus,
                assistantCategory: eventData.navigationAction.assistantFocus?.category,
                navigationLabel: eventData.navigationAction.label,
                navigationReason: eventData.navigationAction.reason,
                tourId: eventData.navigationAction.tourId,
              });
            }
          }
        }
      }

      const resolvedText =
        finalReplyText || accumulatedText.trim() || 'How else can I assist you today?';
      const completedMsg: CompanionMessage = {
        ...initialAssistantMsg,
        text: resolvedText,
        navigationAction: finalAction,
      };
      setMessages((prev) => prev.map((m) => (m.id === assistantMsgId ? completedMsg : m)));

      if (source === 'live') {
        setLiveCaptionAI(resolvedText);
      }

      if (shouldStreamVoice) {
        if (sentenceBuffer.trim()) {
          enqueueSpeechSegment(sentenceBuffer.trim(), token);
        }
        if (ttsWorkerPromise) {
          await ttsWorkerPromise;
        }
        await voiceQueueRef.current?.waitUntilDrained();
      }

      return completedMsg;
    } catch (err) {
      if ((err as {name?: string})?.name === 'AbortError') {
        setMessages((prev) =>
          prev
            .map((m) =>
              m.id === assistantMsgId
                ? {...m, text: m.text.trim() ? `${m.text.trim()} (stopped)` : ''}
                : m
            )
            .filter((m) => m.id !== assistantMsgId || m.text.length > 0)
        );
        return null;
      }
      setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to reach AMA_G AI right now. Please try again.'
      );
      setLastFailedPrompt({text: clean, source});
      return null;
    } finally {
      chatAbortRef.current = null;
      setSending(false);
      setStreamingMsgId(null);
    }
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || sending) return;
    const text = chatInput;
    setChatInput('');
    await sendMessageToCompanion(text, 'chat');
  };

  const handleNewConversation = () => {
    handleStopGenerating();
    setMessages([buildGreetingMessage(teacherName)]);
    setErrorMsg('');
    setLastFailedPrompt(null);
  };

  const handleClearConversation = () => {
    handleStopGenerating();
    setMessages([buildGreetingMessage(teacherName)]);
    setErrorMsg('');
    setLastFailedPrompt(null);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(getHistoryStorageKey(userId));
    }
  };

  const handleCopyMessage = async (msg: CompanionMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const executeNavAction = (action: CompanionNavAction) => {
    onNavigateTab(action.tab, {
      testFocus: action.testFocus,
      assistantFocus: action.assistantFocus,
    });
    if (action.tourId && action.tourId !== 'none') {
      onStartTour(action.tourId as TourDefinition['id']);
    }
  };

  // --- Shared Mic Start Helper with Web Audio Level Metering & Auto Silence VAD ---
  const beginMicRecording = async (
    onLiveInterim?: (txt: string) => void,
    options?: {enableAutoTurn?: boolean; onSilenceDetected?: () => void}
  ): Promise<boolean> => {
    setErrorMsg('');
    setVoiceStatusMsg('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicPermissionState('unavailable');
      setVoiceStatusMsg(
        'Microphone recording is not supported in this browser or context. You can type your message directly below.'
      );
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (liveAbortedRef.current && options?.enableAutoTurn !== undefined) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }
      setMicPermissionState('granted');
      mediaStreamRef.current = stream;
      recordedChunksRef.current = [];
      speechResultBufferRef.current = '';

      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start(220);

      // Web Audio volume meter + smooth silence detection for hands-free turn-taking
      let speechDetected = false;
      let lastSpeechTs = Date.now();
      let silenceFired = false;

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
        const meterCtx = new AudioCtx();
        analyserCtxRef.current = meterCtx;
        const src = meterCtx.createMediaStreamSource(stream);
        const analyser = meterCtx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        const dataArr = new Uint8Array(analyser.fftSize);

        micPollTimerRef.current = window.setInterval(() => {
          analyser.getByteTimeDomainData(dataArr);
          let sumSq = 0;
          for (let i = 0; i < dataArr.length; i++) {
            const norm = (dataArr[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / dataArr.length);
          const scaled = Math.min(1, rms * 5.5);
          setMicLevel(scaled);

          const hasWords = speechResultBufferRef.current.trim().length >= 2;
          if (rms > 0.032 || hasWords) {
            speechDetected = true;
            lastSpeechTs = Date.now();
          }

          if (
            options?.enableAutoTurn &&
            options.onSilenceDetected &&
            speechDetected &&
            !silenceFired &&
            Date.now() - lastSpeechTs > 1450
          ) {
            silenceFired = true;
            options.onSilenceDetected();
          }
        }, 90);
      } catch {
        // Metering optional if browser blocks extra AudioContext
      }

      const SpeechCtor = getSpeechRecognitionCtor();
      if (SpeechCtor) {
        try {
          const rec = new SpeechCtor();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = 'en-US';
          rec.onresult = (event) => {
            let finalText = '';
            let interimText = '';
            for (let i = 0; i < event.results.length; i++) {
              const seg = event.results[i][0]?.transcript || '';
              if (event.results[i].isFinal) {
                finalText += seg + ' ';
              } else {
                interimText += seg;
              }
            }
            const combined = (finalText + interimText).trim();
            speechResultBufferRef.current = combined;
            if (combined.length > 0) {
              speechDetected = true;
              lastSpeechTs = Date.now();
            }
            if (onLiveInterim && combined) {
              onLiveInterim(combined);
            }
          };
          rec.onerror = () => {
            // Silent fallback to MediaRecorder Gemini transcription on stop
          };
          rec.start();
          speechRecRef.current = rec;
        } catch {
          // SpeechRecognition blocked -> MediaRecorder handles transcription cleanly
        }
      }

      return true;
    } catch (err) {
      const errName = (err as {name?: string})?.name || '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setMicPermissionState('denied');
        setVoiceStatusMsg(
          'Microphone permission is blocked. Click the lock/site-settings icon in your browser address bar to allow microphone access, then try again.'
        );
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setMicPermissionState('unavailable');
        setVoiceStatusMsg(
          'No microphone device was detected. Connect a microphone or type your message below.'
        );
      } else {
        const msg =
          err instanceof Error
            ? `Could not access microphone (${err.message}). Check permissions or type your message below.`
            : 'Microphone unavailable. Check browser permissions or type directly below.';
        setVoiceStatusMsg(msg);
      }
      return false;
    }
  };

  const finishMicRecordingAndTranscribe = async (): Promise<string> => {
    const speechCaptured = speechResultBufferRef.current.trim();

    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // Ignore
      }
      speechRecRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    let recordedBlob: Blob | null = null;
    if (recorder && recorder.state !== 'inactive') {
      recordedBlob = await new Promise<Blob | null>((resolve) => {
        recorder.onstop = () => {
          const chunks = recordedChunksRef.current;
          if (chunks.length === 0) {
            resolve(null);
          } else {
            resolve(new Blob(chunks, {type: recorder.mimeType || 'audio/webm'}));
          }
        };
        try {
          recorder.stop();
        } catch {
          resolve(null);
        }
      });
    }
    cleanupMediaCapture();

    if (speechCaptured) {
      return speechCaptured;
    }
    if (recordedBlob && recordedBlob.size > 0 && isOnline) {
      return transcribeAudioBlob(recordedBlob);
    }
    return '';
  };

  // --- Mode 2: Voice to Chat handlers ---
  const handleStartVoiceToChat = async () => {
    voiceQueueRef.current?.unlock();
    setVoicePreviewReady(false);
    setVoiceTranscript('');
    const ok = await beginMicRecording((interim) => {
      setVoiceTranscript(interim);
    });
    if (ok) {
      setIsRecording(true);
    }
  };

  const handleStopVoiceToChat = async () => {
    setIsRecording(false);
    setIsTranscribing(true);
    try {
      const text = await finishMicRecordingAndTranscribe();
      if (!text) {
        setVoiceStatusMsg(
          'No clear speech was captured. You can type or edit your message below, or try recording again.'
        );
      }
      setVoiceTranscript(text);
      setVoicePreviewReady(true);
    } catch (err) {
      setVoiceStatusMsg(
        err instanceof Error ? err.message : 'Unable to transcribe audio. You can type your message below.'
      );
      setVoicePreviewReady(true);
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleSendVoicePreview = async () => {
    const clean = voiceTranscript.trim();
    if (!clean) return;
    setVoicePreviewReady(false);
    setVoiceTranscript('');
    await sendMessageToCompanion(clean, 'voice');
  };

  // --- Mode 3: Live Back-and-Forth Talking handlers ---
  const beginLiveListeningTurn = useCallback(async () => {
    if (liveAbortedRef.current) return;
    cleanupMediaCapture();
    setLiveCaptionUser('');
    const ok = await beginMicRecording(
      (interim) => setLiveCaptionUser(interim),
      {
        enableAutoTurn: autoTurnTakingRef.current,
        onSilenceDetected: () => {
          void handleFinishLiveTurnRef.current?.();
        },
      }
    );
    if (ok && !liveAbortedRef.current) {
      setLivePhase('listening');
    } else {
      setLivePhase('idle');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanupMediaCapture]);

  const handleFinishLiveTurn = async () => {
    if (finishingLiveTurnRef.current) return;
    finishingLiveTurnRef.current = true;
    try {
      setLivePhase('transcribing');
      let spoken = '';
      try {
        spoken = await finishMicRecordingAndTranscribe();
      } catch (err) {
        setVoiceStatusMsg(err instanceof Error ? err.message : 'Could not transcribe audio.');
      }

      if (!spoken || liveAbortedRef.current) {
        if (!liveAbortedRef.current) {
          setLivePhase('idle');
          setLiveCaptionAI('I did not catch that clearly. Tap Speak Now whenever you want to try again.');
        }
        return;
      }

      setLiveCaptionUser(spoken);
      setLivePhase('thinking');
      setLiveCaptionAI('Thinking...');
      const reply = await sendMessageToCompanion(spoken, 'live');
      if (reply && !liveAbortedRef.current) {
        setLiveCaptionAI(reply.text);
      }

      if (
        !liveAbortedRef.current &&
        liveSessionActiveRef.current &&
        autoTurnTakingRef.current &&
        modeRef.current === 'live' &&
        reply
      ) {
        window.setTimeout(() => {
          if (
            !liveAbortedRef.current &&
            liveSessionActiveRef.current &&
            autoTurnTakingRef.current &&
            modeRef.current === 'live'
          ) {
            void beginLiveListeningTurn();
          } else {
            setLivePhase('idle');
          }
        }, 280);
      } else if (!liveAbortedRef.current) {
        setLivePhase('idle');
      }
    } finally {
      finishingLiveTurnRef.current = false;
    }
  };

  const handleFinishLiveTurnRef = useRef(handleFinishLiveTurn);
  handleFinishLiveTurnRef.current = handleFinishLiveTurn;

  const handleStartLiveConversation = async () => {
    voiceQueueRef.current?.unlock();
    liveAbortedRef.current = false;
    stopLiveAudioPlayback();
    setLiveSessionActive(true);
    setLiveCaptionUser('');
    setLiveCaptionAI(
      autoTurnTaking
        ? 'Listening... Speak naturally and pause when done, or tap Send Spoken Question.'
        : 'Listening... Speak your question, then tap Send Spoken Question.'
    );
    await beginLiveListeningTurn();
  };

  const handleInterruptLiveAI = async () => {
    voiceQueueRef.current?.unlock();
    chatAbortRef.current?.abort();
    stopLiveAudioPlayback();
    finishingLiveTurnRef.current = false;
    setSending(false);
    setStreamingMsgId(null);
    setLiveCaptionAI('Stopped speaking — listening to you now...');
    setLiveCaptionUser('');
    await beginLiveListeningTurn();
  };

  const handleEndLiveConversation = () => {
    liveAbortedRef.current = true;
    chatAbortRef.current?.abort();
    cleanupMediaCapture();
    stopLiveAudioPlayback();
    finishingLiveTurnRef.current = false;
    setSending(false);
    setStreamingMsgId(null);
    setLiveSessionActive(false);
    setLivePhase('idle');
    setLiveCaptionAI('Live conversation ended. You can start again or continue in AI Chat anytime—your conversation memory is saved.');
  };

  const activeCoachPrompt = COACH_PROMPTS[coachIndex % COACH_PROMPTS.length];

  const isWaveActive =
    isRecording ||
    livePhase === 'listening' ||
    livePhase === 'speaking' ||
    sending;

  return (
    <div className="space-y-6">
      {/* Header Banner with Blue Animated Voice Visualizer */}
      <section className="glass-obsidian glass-blue-glow rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-lg border border-sky-400/35 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-200">
              <Sparkles className="w-3.5 h-3.5" />
              <span>More Than an AI Tool. Your Intelligent Teaching Companion.</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight silver-text-gradient">
              AMA_G AI ASSISTANT
            </h1>
            <p className="text-sm text-zinc-300 max-w-2xl">
              Your Personal Intelligent Teaching Companion. Chat, speak by voice, or hold natural back-and-forth conversations while AMA_G AI guides you through every tool.
            </p>
          </div>

          {/* Animated Blue Orb & Sound Wave Visualizer + Guided Tour CTA */}
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div
              aria-hidden="true"
              className="rounded-2xl border border-sky-400/25 bg-black/75 px-4 py-3 flex items-center gap-3"
            >
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-400/30 via-zinc-700/60 to-black border border-sky-300/40 flex items-center justify-center shadow-[0_0_24px_rgba(56,189,248,0.3)]">
                <Bot className="w-5 h-5 text-sky-200" />
              </div>
              <div className="flex items-center gap-1 h-7">
                {[0.5, 0.9, 0.65, 1, 0.75, 0.85, 0.55].map((h, i) => (
                  <span
                    key={i}
                    style={{
                      height: `${Math.round(h * 24)}px`,
                      animationDelay: `${i * 95}ms`,
                      animationPlayState: isWaveActive ? 'running' : 'paused',
                    }}
                    className={`w-1 rounded-full transition-colors ${
                      isWaveActive ? 'bg-sky-400 animate-voice-wave' : 'bg-sky-400/45'
                    }`}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onStartTour('full-app')}
              className="silver-cta inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              Guide Me Through the App
            </button>
          </div>
        </div>

        {/* 3 Mode Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-zinc-800/80 pt-5">
          <button
            type="button"
            onClick={() => {
              if (mode === 'live' || liveSessionActive) {
                handleEndLiveConversation();
              } else if (isRecording) {
                cleanupMediaCapture();
                setIsRecording(false);
              }
              setMode('chat');
            }}
            className={`rounded-2xl p-4 text-left border transition flex items-start gap-3 min-h-[76px] cursor-pointer ${
              mode === 'chat'
                ? 'border-sky-400/60 bg-sky-500/15 shadow-[0_0_24px_-8px_rgba(56,189,248,0.35)]'
                : 'border-zinc-800 bg-black/45 hover:border-zinc-600'
            }`}
          >
            <MessageSquare className={`w-5 h-5 shrink-0 mt-0.5 ${mode === 'chat' ? 'text-sky-200' : 'text-zinc-400'}`} />
            <div>
              <p className="text-sm font-bold text-white">Mode 1 · AI Chat</p>
              <p className="text-xs text-zinc-400 mt-0.5">
                Conversational guidance, test prep, lesson ideas &amp; smart navigation.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (mode === 'live' || liveSessionActive) {
                handleEndLiveConversation();
              }
              setMode('voice');
            }}
            className={`rounded-2xl p-4 text-left border transition flex items-start gap-3 min-h-[76px] cursor-pointer ${
              mode === 'voice'
                ? 'border-sky-400/60 bg-sky-500/15 shadow-[0_0_24px_-8px_rgba(56,189,248,0.35)]'
                : 'border-zinc-800 bg-black/45 hover:border-zinc-600'
            }`}
          >
            <Mic className={`w-5 h-5 shrink-0 mt-0.5 ${mode === 'voice' ? 'text-sky-200' : 'text-zinc-400'}`} />
            <div>
              <p className="text-sm font-bold text-white">Mode 2 · Voice to Chat</p>
              <p className="text-xs text-zinc-400 mt-0.5">
                Speak naturally, review or edit your transcript, then send cleanly.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isRecording) {
                cleanupMediaCapture();
                setIsRecording(false);
              }
              setMode('live');
            }}
            className={`rounded-2xl p-4 text-left border transition flex items-start gap-3 min-h-[76px] cursor-pointer ${
              mode === 'live'
                ? 'border-sky-400/60 bg-sky-500/15 shadow-[0_0_24px_-8px_rgba(56,189,248,0.35)]'
                : 'border-zinc-800 bg-black/45 hover:border-zinc-600'
            }`}
          >
            <Volume2 className={`w-5 h-5 shrink-0 mt-0.5 ${mode === 'live' ? 'text-sky-200' : 'text-zinc-400'}`} />
            <div>
              <p className="text-sm font-bold text-white">Mode 3 · Live Talking</p>
              <p className="text-xs text-zinc-400 mt-0.5">
                Back-and-forth voice dialogue with captions, mute &amp; instant interrupt.
              </p>
            </div>
          </button>
        </div>
      </section>

      {!isOnline && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-950/35 px-4 py-3 flex items-center gap-3 text-xs sm:text-sm text-amber-200">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            Internet connection is required for live AI replies and voice transcription. Guided App Tours and Smart Mark Calculator still work offline.
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-red-500/35 bg-red-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-red-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          {lastFailedPrompt && isOnline && !sending && (
            <button
              type="button"
              onClick={() => void sendMessageToCompanion(lastFailedPrompt.text, lastFailedPrompt.source)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-300/40 bg-red-900/50 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800/60 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          )}
        </div>
      )}

      {/* Main Layout: Conversation / Voice Stage + Intelligent Teaching Coach */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* MODE 2: VOICE TO CHAT CONTROLS */}
          {mode === 'voice' && (
            <section className="glass-obsidian glass-blue-glow rounded-3xl p-6 space-y-5 animate-view-enter">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white">Voice to Chat</h2>
                  <p className="text-xs text-zinc-400">
                    Press Start Speaking to request microphone permission. Edit your transcription before sending.
                  </p>
                </div>
                {isRecording && (
                  <span className="inline-flex items-center gap-2 rounded-xl border border-sky-400/50 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse" />
                    Recording Voice...
                  </span>
                )}
              </div>

              {voiceStatusMsg && (
                <div className="rounded-xl border border-amber-400/35 bg-amber-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
                  <span>{voiceStatusMsg}</span>
                  {micPermissionState === 'denied' && (
                    <button
                      type="button"
                      onClick={() => void handleStartVoiceToChat()}
                      className="rounded-lg border border-amber-300/40 bg-amber-900/50 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Retry Mic
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                {!isRecording ? (
                  <button
                    type="button"
                    disabled={isTranscribing || sending}
                    onClick={() => void handleStartVoiceToChat()}
                    className="silver-cta inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm font-semibold min-h-[46px] cursor-pointer disabled:opacity-50"
                  >
                    <Mic className="w-4 h-4" />
                    {isTranscribing ? 'Transcribing Voice...' : 'Start Speaking'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleStopVoiceToChat()}
                    className="inline-flex items-center gap-2 rounded-xl border border-red-400/50 bg-red-950/60 px-5 py-3 text-xs sm:text-sm font-semibold text-red-100 hover:bg-red-900/60 min-h-[46px] cursor-pointer"
                  >
                    <Square className="w-4 h-4" />
                    Stop Recording
                  </button>
                )}

                {isRecording && (
                  <div className="flex items-center gap-1 h-7 px-2.5 rounded-xl border border-emerald-400/35 bg-emerald-950/30">
                    {[0.4, 0.8, 1, 0.7, 0.5].map((h, i) => (
                      <span
                        key={i}
                        style={{height: `${Math.max(5, Math.round(h * (8 + micLevel * 18)))}px`}}
                        className="w-1 rounded-full bg-emerald-400 transition-all duration-75"
                      />
                    ))}
                  </div>
                )}

                {prefs.enabled && !prefs.muted && (
                  <span className="text-xs text-sky-300">
                    Natural Voice Playback Ready
                  </span>
                )}
              </div>

              {(voicePreviewReady || voiceTranscript || isRecording || voiceStatusMsg) && (
                <div className="rounded-2xl border border-zinc-800 bg-black/60 p-4 space-y-3">
                  <label className="block text-xs font-medium text-zinc-400">
                    Transcription Preview (Edit before sending)
                  </label>
                  <textarea
                    rows={3}
                    value={voiceTranscript}
                    onChange={(e) => setVoiceTranscript(e.target.value)}
                    placeholder="Your spoken words will appear here, or type directly if needed..."
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-sm text-white focus:outline-none focus:border-sky-400/60"
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setVoiceTranscript('');
                        setVoicePreviewReady(false);
                        setVoiceStatusMsg('');
                      }}
                      className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white min-h-[40px] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!voiceTranscript.trim() || sending || isRecording}
                      onClick={() => void handleSendVoicePreview()}
                      className="silver-cta inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold min-h-[40px] cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send Message
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* MODE 3: LIVE BACK-AND-FORTH TALKING */}
          {mode === 'live' && (
            <section className="glass-obsidian glass-blue-glow rounded-3xl p-6 space-y-5 animate-view-enter">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-white">Live Back-and-Forth Talking</h2>
                  <p className="text-xs text-zinc-400">
                    Low-latency natural voice dialogue. Speak smoothly, interrupt AMA_G AI anytime, and keep shared chat context.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                      livePhase === 'listening'
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                        : livePhase === 'speaking'
                          ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                          : livePhase === 'thinking' || livePhase === 'transcribing'
                            ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                            : 'border-zinc-700 bg-zinc-900/80 text-zinc-300'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        livePhase === 'listening'
                          ? 'bg-emerald-400 animate-pulse'
                          : livePhase === 'speaking'
                            ? 'bg-sky-400 animate-pulse'
                            : livePhase === 'thinking' || livePhase === 'transcribing'
                              ? 'bg-amber-400 animate-ping'
                              : 'bg-zinc-500'
                      }`}
                    />
                    {livePhase === 'listening' && 'Listening to You...'}
                    {livePhase === 'transcribing' && 'Processing Speech...'}
                    {livePhase === 'thinking' && 'Thinking...'}
                    {livePhase === 'speaking' && 'AMA_G AI Speaking...'}
                    {livePhase === 'idle' && (liveSessionActive ? 'Ready for Next Turn' : 'Standby')}
                  </span>

                  <button
                    type="button"
                    onClick={() => setAutoTurnTaking((v) => !v)}
                    title="Automatically send when you pause speaking and resume listening after AMA_G AI finishes"
                    className={`rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                      autoTurnTaking
                        ? 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                        : 'border-zinc-700 bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    {autoTurnTaking ? 'Hands-Free: On' : 'Manual Turns'}
                  </button>
                </div>
              </div>

              {voiceStatusMsg && (
                <div className="rounded-xl border border-amber-400/35 bg-amber-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
                  <span>{voiceStatusMsg}</span>
                  {micPermissionState === 'denied' && (
                    <button
                      type="button"
                      onClick={() => void handleStartLiveConversation()}
                      className="rounded-lg border border-amber-300/40 bg-amber-900/50 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Retry Mic
                    </button>
                  )}
                </div>
              )}

              {/* Live Captions & Dynamic Mic Waveform Display */}
              <div className="rounded-2xl border border-zinc-800 bg-black/70 p-5 space-y-4">
                <div className="flex items-center justify-center py-2">
                  <div className="flex items-center gap-1.5 h-11">
                    {[0.35, 0.7, 1, 0.6, 0.9, 1, 0.65, 0.85, 0.4].map((h, i) => {
                      const activeHeight =
                        livePhase === 'listening'
                          ? Math.max(8, Math.round(h * (14 + micLevel * 28)))
                          : Math.round(h * 34);
                      return (
                        <span
                          key={i}
                          style={{
                            height: `${activeHeight}px`,
                            animationDelay: `${i * 75}ms`,
                            animationPlayState: livePhase === 'speaking' ? 'running' : 'paused',
                          }}
                          className={`w-1.5 rounded-full transition-all duration-100 ${
                            livePhase === 'listening'
                              ? 'bg-emerald-400'
                              : livePhase === 'speaking'
                                ? 'bg-sky-400 animate-voice-wave'
                                : livePhase === 'thinking'
                                  ? 'bg-amber-400/70'
                                  : 'bg-zinc-700'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  {liveCaptionUser && (
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/75 p-3">
                      <p className="text-[11px] font-semibold text-zinc-400 mb-1">You (Live Captions)</p>
                      <p className="text-sm text-white">{liveCaptionUser}</p>
                    </div>
                  )}
                  <div className="rounded-xl border border-sky-400/25 bg-sky-950/20 p-3.5">
                    <p className="text-[11px] font-semibold text-sky-300 mb-1">AMA_G AI Companion (Live Captions)</p>
                    <p className="text-sm text-zinc-100 leading-relaxed whitespace-pre-wrap">{liveCaptionAI}</p>
                  </div>
                </div>
              </div>

              {/* Teacher Live Controls */}
              <div className="flex flex-wrap items-center gap-3">
                {livePhase === 'listening' ? (
                  <button
                    type="button"
                    onClick={() => void handleFinishLiveTurn()}
                    className="silver-cta inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm font-semibold min-h-[46px] cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    Send Spoken Question
                  </button>
                ) : livePhase === 'speaking' || livePhase === 'thinking' ? (
                  <button
                    type="button"
                    onClick={() => void handleInterruptLiveAI()}
                    className="inline-flex items-center gap-2 rounded-xl border border-sky-400/60 bg-sky-500/20 px-5 py-3 text-xs sm:text-sm font-semibold text-sky-100 hover:bg-sky-500/30 min-h-[46px] cursor-pointer"
                  >
                    <Hand className="w-4 h-4" />
                    Interrupt AI &amp; Speak Now
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={livePhase === 'transcribing'}
                    onClick={() => void handleStartLiveConversation()}
                    className="silver-cta inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm font-semibold min-h-[46px] cursor-pointer disabled:opacity-50"
                  >
                    <Mic className="w-4 h-4" />
                    {liveSessionActive ? 'Tap to Speak Next' : 'Start Live Conversation'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const nextMuted = !liveMuted;
                    setLiveMuted(nextMuted);
                    if (nextMuted) stopLiveAudioPlayback();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-xs font-medium text-zinc-200 hover:text-white min-h-[46px] cursor-pointer"
                >
                  {liveMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  {liveMuted ? 'AI Voice Muted' : 'Mute AI Voice'}
                </button>

                {liveSessionActive && (
                  <button
                    type="button"
                    onClick={handleEndLiveConversation}
                    className="inline-flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-950/50 px-4 py-3 text-xs font-semibold text-red-200 hover:bg-red-900/50 min-h-[46px] cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4" />
                    End Conversation
                  </button>
                )}
              </div>

              <p className="text-[11px] text-zinc-500 leading-relaxed">
                Tip: With Hands-Free enabled, speak normally and pause briefly—AMA_G AI streams its answer immediately sentence-by-sentence, and listens automatically for your reply. Tap Interrupt AI anytime to cut in.
              </p>
            </section>
          )}

          {/* CONVERSATION THREAD (Shared across Chat, Voice, and Live so full context stays visible) */}
          <section className="glass-obsidian rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 pb-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white">Conversation History</h2>
                <p className="text-xs text-zinc-400">
                  AMA_G AI remembers your current conversation context across chat and voice turns.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleNewConversation}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:text-white min-h-[38px] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Chat
                </button>
                <button
                  type="button"
                  onClick={handleClearConversation}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-black/50 px-3 py-2 text-xs font-medium text-zinc-400 hover:text-red-300 min-h-[38px] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </button>
              </div>
            </div>

            {/* Suggested Questions */}
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_QUESTIONS.map((sq) => (
                <button
                  key={sq.label}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendMessageToCompanion(sq.prompt, 'chat')}
                  className="rounded-xl border border-zinc-800 bg-black/55 hover:border-sky-400/40 hover:bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 transition cursor-pointer disabled:opacity-50"
                >
                  {sq.label}
                </button>
              ))}
            </div>

            {/* Messages Window */}
            <div
              ref={chatScrollRef}
              className="space-y-3.5 max-h-[420px] overflow-y-auto pr-1"
            >
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isStreamingHere = streamingMsgId === msg.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl p-4 space-y-2.5 text-xs sm:text-sm leading-relaxed ${
                        isUser
                          ? 'bg-zinc-100 text-zinc-950 font-medium shadow-sm'
                          : 'border border-sky-400/20 bg-zinc-950/90 text-zinc-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 text-[11px]">
                        <span className={isUser ? 'text-zinc-600 font-semibold' : 'text-sky-300 font-semibold'}>
                          {isUser
                            ? msg.source === 'voice'
                              ? 'You (Voice)'
                              : msg.source === 'live'
                                ? 'You (Live Voice)'
                                : 'You'
                            : 'AMA_G AI Companion'}
                        </span>
                        {!isUser && msg.text && !isStreamingHere && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => speak(msg.text, 'AMA_G AI Response', true)}
                              title="Read response aloud"
                              className="p-1 rounded-lg text-zinc-400 hover:text-sky-200 cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCopyMessage(msg)}
                              title="Copy response"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  <span className="text-emerald-300">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      {msg.text ? (
                        <p className="whitespace-pre-wrap">
                          {msg.text}
                          {isStreamingHere && (
                            <span className="inline-block w-1.5 h-4 ml-1 bg-sky-400 align-middle animate-pulse rounded-sm" />
                          )}
                        </p>
                      ) : (
                        <div className="flex items-center gap-2 text-sky-300 text-xs">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Thinking...</span>
                        </div>
                      )}

                      {!isUser && !isStreamingHere && msg.navigationAction && (
                        <div className="pt-2 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-zinc-400">
                            {msg.navigationAction.reason}
                          </span>
                          <button
                            type="button"
                            onClick={() => executeNavAction(msg.navigationAction!)}
                            className="silver-cta inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold min-h-[36px] cursor-pointer"
                          >
                            <span>{msg.navigationAction.label}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Chat Input Box */}
            <form onSubmit={handleChatSubmit} className="flex items-center gap-2.5 pt-2 border-t border-zinc-800/80">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask anything: e.g. 'Create a Grade 7 Natural Science test' or 'Explain how black holes form'..."
                className="flex-1 rounded-xl border border-zinc-700 bg-black/75 px-4 py-3 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-400/60"
              />
              {sending ? (
                <button
                  type="button"
                  onClick={handleStopGenerating}
                  className="inline-flex items-center gap-2 rounded-xl border border-red-400/45 bg-red-950/60 px-4 py-3 text-xs sm:text-sm font-semibold text-red-100 hover:bg-red-900/60 min-h-[46px] cursor-pointer"
                >
                  <Square className="w-4 h-4" />
                  <span className="hidden sm:inline">Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="silver-cta inline-flex items-center gap-2 rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold min-h-[46px] cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              )}
            </form>
          </section>
        </div>

        {/* Right Sidebar: Intelligent Teaching Coach */}
        <aside className="lg:col-span-4 space-y-5">
          <section className="glass-obsidian glass-blue-glow rounded-3xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center shrink-0">
                  <HeartHandshake className="w-5 h-5 text-sky-200" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-sky-300">Teaching Coach</p>
                  <h2 className="text-base font-bold text-white">Intelligent Check-In</h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onToggleCoachEnabled(!coachEnabled)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                  coachEnabled
                    ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-400'
                }`}
              >
                {coachEnabled ? 'Prompts On' : 'Prompts Off'}
              </button>
            </div>

            {!coachEnabled ? (
              <div className="rounded-2xl border border-zinc-800 bg-black/50 p-4 space-y-2 text-xs text-zinc-400">
                <p>Motivational teaching coach check-ins are currently turned off.</p>
                <button
                  type="button"
                  onClick={() => onToggleCoachEnabled(true)}
                  className="text-sky-300 hover:underline font-medium cursor-pointer"
                >
                  Re-enable Coach Suggestions
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-sky-400/20 bg-black/55 p-4 space-y-3">
                  <p className="text-sm font-semibold text-white">
                    {activeCoachPrompt.question}
                  </p>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {activeCoachPrompt.encouragement}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('chat');
                        if (activeCoachPrompt.followUpPrompt.endsWith(' ')) {
                          setChatInput(activeCoachPrompt.followUpPrompt);
                        } else {
                          void sendMessageToCompanion(activeCoachPrompt.followUpPrompt, 'coach');
                        }
                      }}
                      className="silver-cta rounded-xl px-3.5 py-2 text-xs font-semibold min-h-[36px] cursor-pointer"
                    >
                      Ask Companion About This
                    </button>
                    {activeCoachPrompt.actionTab && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigateTab(activeCoachPrompt.actionTab!);
                          if (activeCoachPrompt.tourId) {
                            onStartTour(activeCoachPrompt.tourId);
                          }
                        }}
                        className="rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:text-white min-h-[36px] cursor-pointer"
                      >
                        {activeCoachPrompt.actionLabel}
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-zinc-400">More Coaching Topics</p>
                  <div className="space-y-1.5">
                    {COACH_PROMPTS.map((cp, idx) => (
                      <button
                        key={cp.question}
                        type="button"
                        onClick={() => setCoachIndex(idx)}
                        className={`w-full text-left rounded-xl border px-3 py-2 text-xs transition cursor-pointer ${
                          coachIndex === idx
                            ? 'border-sky-400/45 bg-sky-500/10 text-white font-medium'
                            : 'border-zinc-800/80 bg-black/40 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {cp.question}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Guided Walkthrough Shortcuts */}
          <section className="glass-obsidian rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Compass className="w-4 h-4 text-sky-300" />
              Guided Section Walkthroughs
            </h3>
            <p className="text-xs text-zinc-400">
              Let AMA_G AI open a section and walk you step by step through each button.
            </p>
            <div className="space-y-2">
              {(
                [
                  {id: 'full-app', label: 'Full App Walkthrough'},
                  {id: 'scanner-tour', label: 'How to Scan Paper Marks'},
                  {id: 'test-tour', label: 'How to Generate Tests & Memos'},
                  {id: 'lesson-tour', label: 'How to Preserve Lesson Plan Layouts'},
                  {id: 'excel-tour', label: 'How to Calculate Marks in Excel'},
                ] as const
              ).map((tour) => (
                <button
                  key={tour.id}
                  type="button"
                  onClick={() => onStartTour(tour.id)}
                  className="w-full flex items-center justify-between rounded-xl border border-zinc-800 bg-black/50 hover:border-sky-400/40 px-3.5 py-2.5 text-xs font-medium text-zinc-200 hover:text-white transition cursor-pointer"
                >
                  <span>{tour.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-sky-300" />
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};
