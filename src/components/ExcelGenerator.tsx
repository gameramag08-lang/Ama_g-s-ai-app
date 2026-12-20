import React, {useEffect, useMemo, useState} from 'react';
import {Download, FileSpreadsheet, FileText, Plus, Save, Trash2, Users} from 'lucide-react';
import type {Assessment, Classroom, Learner, MarkEntry} from '../types/ama';
import {exportMarksToExcel, exportMarksToPdf} from '../lib/exports';

interface ExcelGeneratorProps {
  classes: Classroom[];
  learners: Learner[];
  selectedClassId: string;
  initialAssessment?: Assessment | null;
  initialEntries?: MarkEntry[] | null;
  initialTitle?: string;
  isOnline: boolean;
  onSaveAssessment: (
    data: Omit<Assessment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & {id?: string}
  ) => Promise<void>;
}

export const ExcelGenerator: React.FC<ExcelGeneratorProps> = ({
  classes,
  learners,
  selectedClassId,
  initialAssessment,
  initialEntries,
  initialTitle,
  isOnline,
  onSaveAssessment,
}) => {
  const activeClass = classes.find((c) => c.id === selectedClassId) || classes[0] || null;
  const [editingId, setEditingId] = useState<string | undefined>(initialAssessment?.id);
  const [title, setTitle] = useState(
    initialAssessment?.title || initialTitle || 'Dynamic Term Gradebook'
  );
  const [defaultMax, setDefaultMax] = useState(initialAssessment?.maxScore || 100);
  const [entries, setEntries] = useState<MarkEntry[]>(
    initialAssessment?.entries || initialEntries || []
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  useEffect(() => {
    if (initialAssessment) {
      setEditingId(initialAssessment.id);
      setTitle(initialAssessment.title);
      setDefaultMax(initialAssessment.maxScore);
      setEntries(initialAssessment.entries || []);
    } else if (initialEntries && initialEntries.length > 0) {
      setEditingId(undefined);
      if (initialTitle) setTitle(initialTitle);
      setEntries(initialEntries);
    }
  }, [initialAssessment, initialEntries, initialTitle]);

  const classLearners = useMemo(
    () => learners.filter((l) => (!activeClass ? false : l.classId === activeClass.id)),
    [learners, activeClass]
  );

  const stats = useMemo(() => {
    const valid = entries.filter((e) => e.maxScore > 0);
    if (valid.length === 0) {
      return {avg: '0.0', high: '0.0', passRate: '0.0'};
    }
    const pcts = valid.map((e) => (e.score / e.maxScore) * 100);
    const avg = (pcts.reduce((a, b) => a + b, 0) / pcts.length).toFixed(1);
    const high = Math.max(...pcts).toFixed(1);
    const passRate = ((pcts.filter((p) => p >= 50).length / pcts.length) * 100).toFixed(1);
    return {avg, high, passRate};
  }, [entries]);

  const loadRosterRows = () => {
    if (classLearners.length === 0) {
      setFeedback('No learners in this classroom yet. Add learners in Teacher Dashboard or add rows below.');
      return;
    }
    setEntries(
      classLearners.map((l) => ({
        studentCode: l.studentCode,
        studentName: l.fullName,
        score: 0,
        maxScore: defaultMax,
      }))
    );
    setFeedback(`Loaded ${classLearners.length} learners from ${activeClass?.name}.`);
  };

  const addRow = () => {
    setEntries((prev) => [
      ...prev,
      {
        studentCode: `S-${String(prev.length + 1).padStart(2, '0')}`,
        studentName: '',
        score: 0,
        maxScore: defaultMax,
        notes: '',
      },
    ]);
  };

  const updateRow = (idx: number, patch: Partial<MarkEntry>) => {
    setEntries((prev) => prev.map((r, i) => (i === idx ? {...r, ...patch} : r)));
  };

  const handleSave = async () => {
    if (!activeClass) {
      setFeedbackIsError(true);
      setFeedback('Please create or select a classroom in the Teacher Dashboard first.');
      return;
    }
    setSaving(true);
    setFeedback('');
    setFeedbackIsError(false);
    const sameClassAsEdited =
      editingId && initialAssessment?.id === editingId && initialAssessment.classId === activeClass.id;
    try {
      await onSaveAssessment({
        id: sameClassAsEdited ? editingId : undefined,
        classId: activeClass.id,
        title: title.trim() || 'Dynamic Term Gradebook',
        subject: activeClass.subject,
        gradeLevel: activeClass.gradeLevel,
        type: 'excel_workbook',
        status: 'published',
        maxScore: Math.max(1, Math.min(1000, Number(defaultMax) || 100)),
        entries: entries.map((r, idx) => ({
          ...r,
          studentCode: r.studentCode.trim() || `S-${String(idx + 1).padStart(2, '0')}`,
          studentName: r.studentName.trim() || `Learner ${idx + 1}`,
          score: Number.isFinite(Number(r.score)) ? Math.max(0, Number(r.score)) : 0,
          maxScore: Math.max(1, Math.min(1000, Number(r.maxScore) || Number(defaultMax) || 100)),
        })),
      });
      setFeedback(
        isOnline
          ? 'Workbook saved to your encrypted cloud workspace.'
          : 'Workbook saved locally offline. Syncs automatically when reconnected.'
      );
    } catch (err) {
      setFeedbackIsError(true);
      setFeedback(
        err instanceof Error ? err.message : 'Unable to save workbook right now. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section data-tour="excel-workspace" className="glass-obsidian rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">Dynamic Excel Generator</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Build multi-sheet Excel (.xlsx) gradebooks with automatic percentage calculations, letter grades, and cohort analytics—fully functional online or offline.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={loadRosterRows}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              Import Class Roster
            </button>
            <button
              onClick={addRow}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Row
            </button>
          </div>
        </div>

        {/* Workbook Configuration & Live Stats */}
        <div className="grid sm:grid-cols-12 gap-4 items-end border-t border-zinc-800/80 pt-5">
          <div className="sm:col-span-5">
            <label className="block text-xs text-zinc-400 mb-1">Workbook Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-400"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-zinc-400 mb-1">Default Max</label>
            <input
              type="number"
              min={1}
              max={1000}
              value={defaultMax}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDefaultMax(Number.isFinite(v) && v >= 1 ? Math.min(1000, v) : 100);
              }}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm font-mono-tabular text-white focus:outline-none focus:border-zinc-400"
            />
          </div>
          <div className="sm:col-span-5 grid grid-cols-3 gap-3 text-right">
            <div className="rounded-xl bg-black/40 border border-zinc-800/80 px-3 py-2">
              <p className="text-[11px] text-zinc-400">Average</p>
              <p className="text-sm font-bold font-mono-tabular text-white">{stats.avg}%</p>
            </div>
            <div className="rounded-xl bg-black/40 border border-zinc-800/80 px-3 py-2">
              <p className="text-[11px] text-zinc-400">Highest</p>
              <p className="text-sm font-bold font-mono-tabular text-white">{stats.high}%</p>
            </div>
            <div className="rounded-xl bg-black/40 border border-zinc-800/80 px-3 py-2">
              <p className="text-[11px] text-zinc-400">Pass Rate</p>
              <p className="text-sm font-bold font-mono-tabular text-white">{stats.passRate}%</p>
            </div>
          </div>
        </div>

        {/* Interactive Grid */}
        {entries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 p-10 text-center space-y-3">
            <FileSpreadsheet className="w-9 h-9 text-zinc-500 mx-auto" />
            <p className="text-sm text-zinc-400">
              Your spreadsheet grid is empty. Import your class roster or add rows manually.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-zinc-800 rounded-2xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-900/70 text-xs text-zinc-400">
                  <th className="py-2.5 px-3 font-medium">#</th>
                  <th className="py-2.5 px-3 font-medium">Student Code</th>
                  <th className="py-2.5 px-3 font-medium">Learner Name</th>
                  <th className="py-2.5 px-3 font-medium text-right">Score</th>
                  <th className="py-2.5 px-3 font-medium text-right">Max</th>
                  <th className="py-2.5 px-3 font-medium text-right">%</th>
                  <th className="py-2.5 px-3 font-medium">Notes</th>
                  <th className="py-2.5 px-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70 text-sm">
                {entries.map((row, idx) => {
                  const pct = row.maxScore > 0 ? ((row.score / row.maxScore) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={idx} className="hover:bg-zinc-900/40">
                      <td className="p-2.5 font-mono-tabular text-xs text-zinc-500">{idx + 1}</td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.studentCode}
                          onChange={(e) => updateRow(idx, {studentCode: e.target.value})}
                          className="w-24 rounded-lg bg-black/50 border border-zinc-800 px-2 py-1.5 text-xs font-mono-tabular text-zinc-200"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.studentName}
                          onChange={(e) => updateRow(idx, {studentName: e.target.value})}
                          placeholder="Full name"
                          className="w-full min-w-[150px] rounded-lg bg-black/50 border border-zinc-800 px-2.5 py-1.5 text-xs text-white"
                        />
                      </td>
                      <td className="p-2 text-right">
                        <input
                          type="number"
                          min={0}
                          max={1000}
                          value={row.score}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            updateRow(idx, {score: Number.isFinite(v) ? Math.max(0, v) : 0});
                          }}
                          className="w-20 rounded-lg bg-black/50 border border-zinc-800 px-2 py-1.5 text-xs font-mono-tabular text-white text-right"
                        />
                      </td>
                      <td className="p-2 text-right">
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          value={row.maxScore}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            updateRow(idx, {maxScore: Number.isFinite(v) && v >= 1 ? Math.min(1000, v) : 1});
                          }}
                          className="w-20 rounded-lg bg-black/50 border border-zinc-800 px-2 py-1.5 text-xs font-mono-tabular text-zinc-300 text-right"
                        />
                      </td>
                      <td className="p-2.5 font-mono-tabular text-xs text-right text-zinc-200">
                        {pct}%
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.notes || ''}
                          onChange={(e) => updateRow(idx, {notes: e.target.value})}
                          placeholder="Remarks"
                          className="w-full min-w-[120px] rounded-lg bg-black/50 border border-zinc-800 px-2 py-1.5 text-xs text-zinc-300"
                        />
                      </td>
                      <td className="p-2 text-right">
                        <button
                          onClick={() => setEntries((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label="Remove row"
                          className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {feedback && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs ${
              feedbackIsError
                ? 'border-red-500/35 bg-red-950/40 text-red-200'
                : 'border-emerald-500/30 bg-emerald-950/30 text-emerald-200'
            }`}
          >
            {feedback}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() =>
              exportMarksToExcel({
                title,
                subject: activeClass?.subject || 'General',
                className: activeClass?.name || 'Classroom',
                entries,
              })
            }
            disabled={entries.length === 0}
            className="silver-cta inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer disabled:opacity-45"
          >
            <Download className="w-4 h-4" />
            Download Excel (.xlsx)
          </button>

          <button
            onClick={() =>
              exportMarksToPdf({
                title,
                subject: activeClass?.subject || 'General',
                className: activeClass?.name || 'Classroom',
                entries,
              })
            }
            disabled={entries.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-100 hover:bg-zinc-800 min-h-[44px] cursor-pointer disabled:opacity-45"
          >
            <FileText className="w-4 h-4" />
            Export PDF Report
          </button>

          <button
            onClick={handleSave}
            disabled={saving || entries.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-100 hover:bg-zinc-800 min-h-[44px] cursor-pointer disabled:opacity-45"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Workbook'}
          </button>
        </div>
      </section>
    </div>
  );
};
