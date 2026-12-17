import React, {useEffect, useState} from 'react';
import {CheckCircle2, Eye, EyeOff, FileText, Save, Sparkles, Volume2, WifiOff} from 'lucide-react';
import type {Assessment, Classroom, TestFocusMode, TestQuestion} from '../types/ama';
import {exportTestToPdf} from '../lib/exports';
import {useNarrator} from '../context/NarratorContext';

interface TestGeneratorProps {
  classes: Classroom[];
  selectedClassId: string;
  initialAssessment?: Assessment | null;
  focusMode?: TestFocusMode;
  isOnline: boolean;
  getIdToken: () => Promise<string>;
  onSaveAssessment: (
    data: Omit<Assessment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & {id?: string}
  ) => Promise<void>;
}

export const TestGenerator: React.FC<TestGeneratorProps> = ({
  classes,
  selectedClassId,
  initialAssessment,
  focusMode = 'test',
  isOnline,
  getIdToken,
  onSaveAssessment,
}) => {
  const {speak} = useNarrator();
  const activeClass = classes.find((c) => c.id === selectedClassId) || classes[0] || null;
  const [generatorFocus, setGeneratorFocus] = useState<TestFocusMode>(focusMode);
  const [subject, setSubject] = useState(activeClass?.subject || 'Mathematics');
  const [gradeLevel, setGradeLevel] = useState(activeClass?.gradeLevel || 'Grade 10');
  const [topic, setTopic] = useState('Linear Equations & Inequalities');
  const [questionCount, setQuestionCount] = useState(8);
  const [difficulty, setDifficulty] = useState('Balanced');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([
    'Multiple Choice',
    'Short Answer',
  ]);

  const [testTitle, setTestTitle] = useState(initialAssessment?.title || '');
  const [instructions, setInstructions] = useState(
    initialAssessment?.instructions || 'Read each question carefully and show all working.'
  );
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [totalMarks, setTotalMarks] = useState(initialAssessment?.maxScore || 40);
  const [questions, setQuestions] = useState<TestQuestion[]>(initialAssessment?.questions || []);
  const [showKey, setShowKey] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    setGeneratorFocus(focusMode);
    if (focusMode === 'memorandum') {
      setShowKey(true);
    }
  }, [focusMode]);

  useEffect(() => {
    if (initialAssessment && initialAssessment.type === 'generated_test') {
      setTestTitle(initialAssessment.title);
      setSubject(initialAssessment.subject);
      setGradeLevel(initialAssessment.gradeLevel || 'General');
      setInstructions(initialAssessment.instructions || 'Answer all questions.');
      setTotalMarks(initialAssessment.maxScore);
      setQuestions(initialAssessment.questions || []);
    }
  }, [initialAssessment]);

  const toggleType = (label: string) => {
    setSelectedTypes((prev) =>
      prev.includes(label) ? (prev.length > 1 ? prev.filter((x) => x !== label) : prev) : [...prev, label]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setErrorMsg('Internet connection required to generate tests with AMA_G AI.');
      return;
    }
    setGenerating(true);
    setErrorMsg('');
    setStatusMsg('');

    const styleTopic =
      generatorFocus === 'worksheet'
        ? `Classroom Practice Worksheet: ${topic}`
        : generatorFocus === 'memorandum'
          ? `${topic} (Include detailed marking memorandum guidelines per question)`
          : topic;

    try {
      const token = await getIdToken();
      const res = await fetch('/api/ai/generate-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          subject,
          gradeLevel,
          topic: styleTopic,
          questionCount,
          difficulty,
          questionTypes: selectedTypes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate test');
      }
      const generatedTitle = data.title || `${subject}: ${topic}`;
      setTestTitle(
        generatorFocus === 'worksheet' && !generatedTitle.toLowerCase().includes('worksheet')
          ? `Worksheet · ${generatedTitle}`
          : generatedTitle
      );
      setInstructions(data.instructions || 'Answer all questions clearly.');
      setDurationMinutes(data.durationMinutes || 45);
      setTotalMarks(data.totalMarks || 40);
      setQuestions(Array.isArray(data.questions) ? data.questions : []);
      setStatusMsg(
        generatorFocus === 'worksheet'
          ? 'Classroom practice worksheet generated.'
          : generatorFocus === 'memorandum'
            ? 'Assessment and marking memorandum generated.'
            : 'Test paper and marking rubric generated.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate test.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!activeClass) {
      setErrorMsg('Create or select a classroom in the Teacher Dashboard first.');
      return;
    }
    if (questions.length === 0) return;
    setSaving(true);
    setErrorMsg('');
    try {
      await onSaveAssessment({
        id: initialAssessment?.type === 'generated_test' ? initialAssessment.id : undefined,
        classId: activeClass.id,
        title: testTitle || `${subject} Assessment`,
        subject,
        gradeLevel,
        type: 'generated_test',
        status: 'published',
        maxScore: totalMarks,
        instructions,
        questions,
      });
      setStatusMsg(
        isOnline
          ? `Saved to ${activeClass.name}.`
          : `Saved offline for ${activeClass.name}. Syncs automatically when reconnected.`
      );
    } finally {
      setSaving(false);
    }
  };

  const headingByFocus =
    generatorFocus === 'memorandum'
      ? 'Memorandum & Marking Key Generator'
      : generatorFocus === 'worksheet'
        ? 'AI Classroom Worksheet Generator'
        : 'AI Test & Rubric Generator';

  return (
    <div className="space-y-6">
      <section className="glass-obsidian rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-bold text-white">{headingByFocus}</h1>
            <p className="text-sm text-zinc-400">
              Create structured assessments, classroom worksheets, and marking memorandums with Student &amp; Teacher Key PDF exports.
            </p>
            <div
              data-tour="test-mode-switch"
              className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-black/60 border border-zinc-800 w-fit"
            >
              {(
                [
                  {id: 'test', label: 'Test & Exam'},
                  {id: 'memorandum', label: 'Memorandum & Key'},
                  {id: 'worksheet', label: 'Worksheet'},
                ] as const
              ).map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setGeneratorFocus(tabItem.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    generatorFocus === tabItem.id
                      ? 'bg-zinc-100 text-zinc-950 font-semibold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                speak(
                  'To generate a test and memorandum, enter your subject, grade level, topic, difficulty, and question count, then select Generate Test and Key. Once created, you can toggle the Answer Key view and export separate Student Question Papers and Teacher Answer Keys as PDFs.',
                  'How to Generate Tests',
                  true,
                  'test_guide'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Guide Me
            </button>
            {!isOnline && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-950/40 px-3.5 py-2 text-xs text-amber-200">
                <WifiOff className="w-4 h-4 shrink-0" />
                AI Generation offline · Saved tests export to PDF offline
              </div>
            )}
          </div>
        </div>

        <form data-tour="test-builder-form" onSubmit={handleGenerate} className="grid sm:grid-cols-12 gap-4 border-t border-zinc-800/80 pt-5">
          <div className="sm:col-span-3">
            <label className="block text-xs text-zinc-400 mb-1">Subject</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-400"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs text-zinc-400 mb-1">Grade / Level</label>
            <input
              type="text"
              required
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-400"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs text-zinc-400 mb-1">Topic / Curriculum Unit</label>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-400"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-zinc-400 mb-1">Questions</label>
            <input
              type="number"
              min={1}
              max={25}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value) || 8)}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm font-mono-tabular text-white focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block text-xs text-zinc-400 mb-1">Difficulty</label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-400"
            >
              <option value="Foundational">Foundational</option>
              <option value="Balanced">Balanced</option>
              <option value="Exam Rigor">Exam Rigor</option>
            </select>
          </div>

          <div className="sm:col-span-5">
            <label className="block text-xs text-zinc-400 mb-1">Question Formats</label>
            <div className="flex flex-wrap gap-2">
              {['Multiple Choice', 'Short Answer', 'Problem Solving'].map((fmt) => {
                const active = selectedTypes.includes(fmt);
                return (
                  <button
                    type="button"
                    key={fmt}
                    onClick={() => toggleType(fmt)}
                    className={`rounded-xl px-3 py-2 text-xs font-medium border transition min-h-[40px] cursor-pointer ${
                      active
                        ? 'bg-zinc-100 text-zinc-950 border-white'
                        : 'bg-zinc-900/80 text-zinc-300 border-zinc-700 hover:bg-zinc-800'
                    }`}
                  >
                    {fmt}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={!isOnline || generating}
              className="silver-cta w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              {!isOnline
                ? 'Requires Internet'
                : generating
                  ? 'Generating...'
                  : 'Generate Test'}
            </button>
          </div>
        </form>

        {errorMsg && (
          <div className="rounded-xl border border-red-500/30 bg-red-950/40 px-4 py-2.5 text-xs text-red-200">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
      </section>

      {questions.length > 0 && (
        <section className="glass-obsidian rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800 pb-4">
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-bold text-white">{testTitle}</h2>
              <p className="text-xs text-zinc-400">
                {subject} · {gradeLevel} · {durationMinutes} min · {totalMarks} marks
              </p>
              <p className="text-xs text-zinc-300 pt-1">{instructions}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => setShowKey((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
              >
                {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showKey ? 'Hide Answer Key' : 'Show Answer Key'}
              </button>

              <button
                onClick={() =>
                  exportTestToPdf({
                    title: testTitle,
                    subject,
                    gradeLevel,
                    instructions,
                    durationMinutes,
                    totalMarks,
                    questions,
                    includeAnswerKey: false,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                Student PDF
              </button>

              <button
                onClick={() =>
                  exportTestToPdf({
                    title: testTitle,
                    subject,
                    gradeLevel,
                    instructions,
                    durationMinutes,
                    totalMarks,
                    questions,
                    includeAnswerKey: true,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                Teacher Key PDF
              </button>

              <button
                onClick={handleSave}
                disabled={saving}
                className="silver-cta inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold min-h-[40px] cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Test'}
              </button>
            </div>
          </div>

          <div className="divide-y divide-zinc-800/70">
            {questions.map((q) => (
              <div key={q.number} className="py-4 space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <p className="text-sm font-medium text-white leading-relaxed">
                    <span className="font-mono-tabular text-zinc-400 mr-2">{q.number}.</span>
                    {q.prompt}
                  </p>
                  <span className="text-xs font-mono-tabular text-zinc-400 whitespace-nowrap shrink-0">
                    {q.marks} mk
                  </span>
                </div>

                {q.options && q.options.length > 0 && (
                  <ul className="grid sm:grid-cols-2 gap-1.5 pl-6 text-xs text-zinc-300">
                    {q.options.map((opt, idx) => (
                      <li key={idx}>
                        <span className="font-mono-tabular text-zinc-500 mr-1.5">
                          {String.fromCharCode(65 + idx)})
                        </span>
                        {opt}
                      </li>
                    ))}
                  </ul>
                )}

                {showKey && (
                  <div className="ml-6 mt-2 rounded-xl bg-black/50 border border-zinc-800 px-3.5 py-2.5 text-xs text-zinc-300 space-y-1">
                    <p>
                      <strong className="text-white">Answer:</strong> {q.correctAnswer}
                    </p>
                    {q.rubricNote && <p className="text-zinc-400">Rubric: {q.rubricNote}</p>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
