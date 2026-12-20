import React, {useEffect, useState} from 'react';
import {BookMarked, Camera, FileText, Save, Send, Volume2, WifiOff} from 'lucide-react';
import type {
  AINote,
  Assessment,
  AssistantFocusMode,
  Classroom,
  Learner,
  LessonPlanLayoutDocument,
} from '../types/ama';
import {LessonPlanScanner} from './LessonPlanScanner';
import {useNarrator} from '../context/NarratorContext';

interface AIAssistantProps {
  classes: Classroom[];
  learners: Learner[];
  assessments: Assessment[];
  aiNotes: AINote[];
  selectedClassId: string;
  initialFocus?: AssistantFocusMode | null;
  initialNote?: AINote | null;
  isOnline: boolean;
  getIdToken: () => Promise<string>;
  onSaveNote: (data: {
    id?: string;
    title: string;
    category: AINote['category'];
    content: string;
  }) => Promise<void>;
}

const MODES: {id: AINote['category']; label: string; placeholder: string}[] = [
  {
    id: 'lesson',
    label: 'Lesson Plan',
    placeholder: 'e.g. Create a 50-minute interactive lesson on quadratic factoring with exit ticket.',
  },
  {
    id: 'rubric',
    label: 'Grading Rubric',
    placeholder: 'e.g. Design a 4-level analytical rubric for a Grade 11 science lab report.',
  },
  {
    id: 'feedback',
    label: 'Report Comments',
    placeholder: 'e.g. Write constructive report card comments for a Grade 9 learner scoring 74% with strong problem solving.',
  },
  {
    id: 'analyze',
    label: 'Cohort Analysis',
    placeholder: 'e.g. Identify skill gaps and suggest 3 remediation activities for my current class.',
  },
];

function extractLayoutFromNote(content: string): {
  layout: LessonPlanLayoutDocument | null;
  readableText: string;
} {
  const match = content.match(/^<!--AMA_G_LAYOUT_JSON:([\s\S]*?)-->\n?/);
  if (!match) return {layout: null, readableText: content};
  try {
    const parsed = JSON.parse(match[1]) as LessonPlanLayoutDocument;
    return {
      layout: parsed,
      readableText: content.slice(match[0].length),
    };
  } catch {
    return {layout: null, readableText: content};
  }
}

export const AIAssistant: React.FC<AIAssistantProps> = ({
  classes,
  learners,
  assessments,
  aiNotes,
  selectedClassId,
  initialFocus,
  initialNote,
  isOnline,
  getIdToken,
  onSaveNote,
}) => {
  const {speak} = useNarrator();
  const activeClass = classes.find((c) => c.id === selectedClassId) || classes[0] || null;
  const [mode, setMode] = useState<AINote['category']>(initialFocus?.category || 'lesson');
  const [lessonSubTab, setLessonSubTab] = useState<'scanner' | 'writer'>(
    initialFocus?.lessonSubTab || 'scanner'
  );
  const [loadedLayout, setLoadedLayout] = useState<LessonPlanLayoutDocument | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | undefined>(undefined);

  const [prompt, setPrompt] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [reply, setReply] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedBanner, setSavedBanner] = useState('');

  useEffect(() => {
    if (initialFocus) {
      setMode(initialFocus.category);
      if (initialFocus.lessonSubTab) {
        setLessonSubTab(initialFocus.lessonSubTab);
      }
      if (initialFocus.promptHint) {
        setPrompt(initialFocus.promptHint);
      }
    }
  }, [initialFocus]);

  useEffect(() => {
    if (!initialNote) return;
    const extracted = extractLayoutFromNote(initialNote.content);
    setMode(initialNote.category);
    setEditingNoteId(initialNote.id);
    if (extracted.layout) {
      setLessonSubTab('scanner');
      setLoadedLayout(extracted.layout);
    } else {
      if (initialNote.category === 'lesson') {
        setLessonSubTab('writer');
      }
      setNoteTitle(initialNote.title);
      setReply(extracted.readableText);
    }
  }, [initialNote]);

  const activeModeMeta = MODES.find((m) => m.id === mode) || MODES[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setErrorMsg('AMA_G AI Assistant requires an active internet connection.');
      return;
    }
    if (!prompt.trim()) return;
    setLoading(true);
    setErrorMsg('');
    setSavedBanner('');

    let context = '';
    if (includeContext && activeClass) {
      const count = learners.filter((l) => l.classId === activeClass.id).length;
      const classAssessments = assessments.filter((a) => a.classId === activeClass.id);
      context = `Class: ${activeClass.name} (${activeClass.subject}, ${activeClass.gradeLevel}), Learners: ${count}, Saved Assessments: ${classAssessments.length}`;
    }

    try {
      const token = await getIdToken();
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({mode, prompt, context}),
      });
      const rawText = await res.text();
      let data: {reply?: string; error?: string} = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(`Server returned an unexpected response (${res.status}).`);
      }
      if (!res.ok) {
        throw new Error(data.error || 'AI Assistant error');
      }
      setReply(data.reply || '');
      setEditingNoteId(undefined);
      setNoteTitle(`${activeModeMeta.label}: ${prompt.trim().slice(0, 50)}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete AI request.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!reply.trim()) return;
    setSaving(true);
    setErrorMsg('');
    setSavedBanner('');
    try {
      await onSaveNote({
        id: editingNoteId,
        title: noteTitle.trim() || `${activeModeMeta.label} Note`,
        category: mode,
        content: reply,
      });
      setSavedBanner(
        isOnline
          ? 'Saved to your AI Notes library.'
          : 'Saved offline. Will sync to your cloud library when reconnected.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save note right now.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 glass-obsidian rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">AMA_G AI Teaching Tools</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Scan &amp; preserve lesson plan layouts, draft lesson plans, grading rubrics, learner feedback, and cohort interventions.
            </p>
          </div>
          {!isOnline && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-950/40 px-3.5 py-2 text-xs text-amber-200">
              <WifiOff className="w-4 h-4 shrink-0" />
              Offline · AI tools paused until online
            </div>
          )}
        </div>

        {/* Mode Segmented Control */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-black/60 border border-zinc-800 w-fit">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer ${
                  mode === m.id
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === 'lesson' && (
            <div className="flex gap-1.5 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
              <button
                type="button"
                onClick={() => setLessonSubTab('scanner')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  lessonSubTab === 'scanner'
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                Photo / Doc Layout Scanner
              </button>
              <button
                type="button"
                onClick={() => setLessonSubTab('writer')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  lessonSubTab === 'writer'
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Quick Text Draft
              </button>
            </div>
          )}
        </div>

        {mode === 'lesson' && lessonSubTab === 'scanner' ? (
          <LessonPlanScanner
            activeClass={activeClass}
            isOnline={isOnline}
            getIdToken={getIdToken}
            onSaveNote={onSaveNote}
            loadedLayoutFromNote={loadedLayout}
          />
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={activeModeMeta.placeholder}
                className="w-full rounded-xl bg-black/60 border border-zinc-700 px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeContext}
                    onChange={(e) => setIncludeContext(e.target.checked)}
                    className="rounded border-zinc-600 bg-zinc-900"
                  />
                  Include active classroom context {activeClass ? `(${activeClass.name})` : ''}
                </label>

                <button
                  type="submit"
                  disabled={!isOnline || loading || !prompt.trim()}
                  className="silver-cta inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Send className="w-4 h-4" />
                  {!isOnline ? 'Internet Required' : loading ? 'Generating...' : 'Run AMA_G AI'}
                </button>
              </div>
            </form>

            {errorMsg && (
              <div className="rounded-xl border border-red-500/30 bg-red-950/40 px-4 py-2.5 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            {reply && (
              <div className="border-t border-zinc-800 pt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    className="flex-1 min-w-[220px] rounded-xl bg-black/60 border border-zinc-700 px-3.5 py-2 text-sm font-medium text-white"
                  />
                  <button
                    type="button"
                    onClick={() => speak(reply, noteTitle || activeModeMeta.label, true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Read Aloud
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 min-h-[40px] cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Saving...' : 'Save Note'}
                  </button>
                </div>

                {savedBanner && (
                  <p className="text-xs text-emerald-300">{savedBanner}</p>
                )}

                <textarea
                  rows={10}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  className="w-full rounded-2xl bg-black/55 border border-zinc-800/90 p-5 text-sm text-zinc-200 leading-relaxed focus:outline-none focus:border-zinc-500"
                />
              </div>
            )}
          </>
        )}
      </section>

      {/* Saved Library (Accessible Offline) */}
      <aside className="lg:col-span-4 glass-obsidian rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <BookMarked className="w-4 h-4 text-zinc-300" />
          <h2 className="text-base font-semibold text-white">Saved Notes Library</h2>
        </div>

        {aiNotes.length === 0 ? (
          <p className="text-xs text-zinc-400 leading-relaxed">
            Saved lesson layouts, plans, rubrics, and feedback notes appear here and stay readable offline.
          </p>
        ) : (
          <div className="divide-y divide-zinc-800/70">
            {aiNotes.map((note) => {
              const extracted = extractLayoutFromNote(note.content);
              return (
                <button
                  key={note.id}
                  onClick={() => {
                    setMode(note.category);
                    setEditingNoteId(note.id);
                    if (extracted.layout) {
                      setLessonSubTab('scanner');
                      setLoadedLayout(extracted.layout);
                    } else {
                      if (note.category === 'lesson') {
                        setLessonSubTab('writer');
                      }
                      setNoteTitle(note.title);
                      setReply(extracted.readableText);
                    }
                  }}
                  className="w-full text-left py-3 hover:bg-zinc-900/50 rounded-lg px-2 transition cursor-pointer"
                >
                  <p className="text-sm font-medium text-white truncate">{note.title}</p>
                  <p className="text-xs text-zinc-400 capitalize mt-0.5">
                    {extracted.layout ? 'Preserved Layout Template' : note.category}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </aside>
    </div>
  );
};
