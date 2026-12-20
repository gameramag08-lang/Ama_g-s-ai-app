import React, {useMemo, useState} from 'react';
import {
  BookOpen,
  FileSpreadsheet,
  FileText,
  Plus,
  ScanLine,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type {AINote, AppTab, Assessment, Classroom, Learner} from '../types/ama';
import {exportMarksToExcel, exportMarksToPdf, exportTestToPdf} from '../lib/exports';

interface TeacherDashboardProps {
  classes: Classroom[];
  learners: Learner[];
  assessments: Assessment[];
  aiNotes: AINote[];
  selectedClassId: string;
  onSelectClass: (id: string) => void;
  onCreateClass: (data: {
    name: string;
    subject: string;
    gradeLevel: string;
    academicTerm: string;
  }) => Promise<void>;
  onCreateLearner: (data: {
    classId: string;
    studentCode: string;
    fullName: string;
    notes: string;
  }) => Promise<void>;
  onDeleteAssessment: (id: string) => Promise<void>;
  onNavigateTab: (tab: AppTab, assessment?: Assessment) => void;
  isLoading: boolean;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  classes,
  learners,
  assessments,
  aiNotes,
  selectedClassId,
  onSelectClass,
  onCreateClass,
  onCreateLearner,
  onDeleteAssessment,
  onNavigateTab,
  isLoading,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showClassForm, setShowClassForm] = useState(false);
  const [className, setClassName] = useState('');
  const [classSubject, setClassSubject] = useState('');
  const [classGrade, setClassGrade] = useState('');
  const [classTerm, setClassTerm] = useState('Term 1');
  const [savingClass, setSavingClass] = useState(false);

  const [showLearnerForm, setShowLearnerForm] = useState(false);
  const [studentCode, setStudentCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [learnerNotes, setLearnerNotes] = useState('');
  const [savingLearner, setSavingLearner] = useState(false);
  const [dashboardError, setDashboardError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0] || null,
    [classes, selectedClassId]
  );

  const filteredLearners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return learners
      .filter((l) => (!activeClass ? true : l.classId === activeClass.id))
      .filter((l) =>
        !q
          ? true
          : l.fullName.toLowerCase().includes(q) || l.studentCode.toLowerCase().includes(q)
      );
  }, [learners, activeClass, searchQuery]);

  const classAssessments = useMemo(
    () => assessments.filter((a) => (!activeClass ? true : a.classId === activeClass.id)),
    [assessments, activeClass]
  );

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim() || !classSubject.trim() || !classGrade.trim()) return;
    setSavingClass(true);
    setDashboardError('');
    try {
      await onCreateClass({
        name: className,
        subject: classSubject,
        gradeLevel: classGrade,
        academicTerm: classTerm,
      });
      setClassName('');
      setClassSubject('');
      setClassGrade('');
      setShowClassForm(false);
    } catch (err) {
      setDashboardError(err instanceof Error ? err.message : 'Unable to create classroom.');
    } finally {
      setSavingClass(false);
    }
  };

  const handleAddLearner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !studentCode.trim() || !fullName.trim()) return;
    setSavingLearner(true);
    setDashboardError('');
    try {
      await onCreateLearner({
        classId: activeClass.id,
        studentCode,
        fullName,
        notes: learnerNotes,
      });
      setStudentCode('');
      setFullName('');
      setLearnerNotes('');
      setShowLearnerForm(false);
    } catch (err) {
      setDashboardError(err instanceof Error ? err.message : 'Unable to add learner.');
    } finally {
      setSavingLearner(false);
    }
  };

  const handleConfirmDeleteAssessment = async (id: string) => {
    setDeletingId(id);
    setDashboardError('');
    try {
      await onDeleteAssessment(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setDashboardError(err instanceof Error ? err.message : 'Unable to delete assessment.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {dashboardError && (
        <div className="rounded-xl border border-red-500/35 bg-red-950/40 px-4 py-3 text-xs sm:text-sm text-red-200 flex items-center justify-between gap-3">
          <span>{dashboardError}</span>
          <button
            type="button"
            onClick={() => setDashboardError('')}
            className="text-red-300 hover:text-white text-xs font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      {/* Hero Banner & Quick Actions */}
      <section className="glass-obsidian rounded-2xl overflow-hidden relative">
        <div className="grid lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-zinc-400">
                Educator Command Workspace · Multi-Device Sync
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                {activeClass ? `${activeClass.name} — ${activeClass.subject}` : 'AMA_G AI Teacher Dashboard'}
              </h1>
              <p className="text-sm text-zinc-400 max-w-2xl leading-relaxed">
                Manage protected learner rosters, scan paper mark sheets with AI vision, generate Excel gradebooks, and publish printable tests across Windows, Android, iPhone, and iPad.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => onNavigateTab('scanner')}
                className="silver-cta inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
              >
                <ScanLine className="w-4 h-4" />
                Scan Marks
              </button>
              <button
                onClick={() => onNavigateTab('excel')}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-2.5 text-sm font-medium text-zinc-100 hover:bg-zinc-800 transition whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-zinc-300" />
                Excel Studio
              </button>
              <button
                onClick={() => onNavigateTab('tests')}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-2.5 text-sm font-medium text-zinc-100 hover:bg-zinc-800 transition whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
              >
                <FileText className="w-4 h-4 text-zinc-300" />
                Generate Test
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 relative min-h-[180px] bg-zinc-950 border-t lg:border-t-0 lg:border-l border-zinc-800/80">
            <img
              src="/src/assets/images/amag_studio_backdrop_1797459951235.jpg"
              alt="AMA_G AI studio workspace"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-6 flex flex-col justify-end">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="AMA_G AI Emblem"
                  className="w-10 h-10 rounded-xl border border-zinc-600/60"
                />
                <div>
                  <p className="text-sm font-semibold text-white">AMA_G AI Suite</p>
                  <p className="text-xs text-zinc-300">Encrypted Cloud &amp; Offline Sync</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          style={{'--stagger': 0} as React.CSSProperties}
          className="glass-obsidian glass-interactive animate-card-enter rounded-2xl p-5"
        >
          <p className="text-xs text-zinc-400">Active Classrooms</p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono-tabular text-white">
            {isLoading ? '—' : classes.length}
          </p>
        </div>
        <div
          style={{'--stagger': 1} as React.CSSProperties}
          className="glass-obsidian glass-interactive animate-card-enter rounded-2xl p-5"
        >
          <p className="text-xs text-zinc-400">Registered Learners</p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono-tabular text-white">
            {isLoading ? '—' : learners.length}
          </p>
        </div>
        <div
          style={{'--stagger': 2} as React.CSSProperties}
          className="glass-obsidian glass-interactive animate-card-enter rounded-2xl p-5"
        >
          <p className="text-xs text-zinc-400">Saved Assessments</p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono-tabular text-white">
            {isLoading ? '—' : assessments.length}
          </p>
        </div>
        <div
          style={{'--stagger': 3} as React.CSSProperties}
          className="glass-obsidian glass-interactive animate-card-enter rounded-2xl p-5"
        >
          <p className="text-xs text-zinc-400">AI Teaching Notes</p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono-tabular text-white">
            {isLoading ? '—' : aiNotes.length}
          </p>
        </div>
      </section>

      {/* Classrooms & Learner Roster */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Classroom Selector */}
        <section data-tour="dashboard-classes" className="lg:col-span-4 glass-obsidian rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-4 h-4 text-zinc-300" />
              <h2 className="text-base font-semibold text-white">Classrooms</h2>
            </div>
            <button
              onClick={() => setShowClassForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition whitespace-nowrap shrink-0 min-h-[36px] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Class
            </button>
          </div>

          {showClassForm && (
            <form onSubmit={handleAddClass} className="space-y-3 border-t border-zinc-800 pt-4">
              <input
                type="text"
                required
                placeholder="Class Name (e.g. Grade 11A)"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Subject"
                  value={classSubject}
                  onChange={(e) => setClassSubject(e.target.value)}
                  className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
                />
                <input
                  type="text"
                  required
                  placeholder="Grade Level"
                  value={classGrade}
                  onChange={(e) => setClassGrade(e.target.value)}
                  className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
                />
              </div>
              <input
                type="text"
                placeholder="Academic Term (e.g. Term 1)"
                value={classTerm}
                onChange={(e) => setClassTerm(e.target.value)}
                className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={savingClass}
                  className="silver-cta rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingClass ? 'Saving...' : 'Create Classroom'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowClassForm(false)}
                  className="rounded-xl px-3 py-2 text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {classes.length === 0 ? (
            <div className="border-t border-zinc-800/80 pt-6 text-center space-y-3">
              <p className="text-sm text-zinc-400">
                No classrooms yet. Create your first cohort to organize learners and save mark sheets.
              </p>
              <button
                onClick={() => setShowClassForm(true)}
                className="silver-cta rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Create First Class
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/70">
              {classes.map((cls) => {
                const isSelected = activeClass?.id === cls.id;
                const count = learners.filter((l) => l.classId === cls.id).length;
                return (
                  <button
                    key={cls.id}
                    onClick={() => onSelectClass(cls.id)}
                    className={`w-full text-left py-3.5 px-3 rounded-xl transition flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected ? 'bg-zinc-800/80 text-white' : 'text-zinc-300 hover:bg-zinc-900/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{cls.name}</p>
                      <p className="text-xs text-zinc-400 truncate">
                        {cls.subject} · {cls.gradeLevel}
                      </p>
                    </div>
                    <span className="text-xs font-mono-tabular text-zinc-400 shrink-0">
                      {count} learners
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Learner Roster */}
        <section className="lg:col-span-8 glass-obsidian rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-zinc-300" />
              <h2 className="text-base font-semibold text-white">
                {activeClass ? `${activeClass.name} Roster` : 'Learner Roster'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  placeholder="Filter learners..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="rounded-xl bg-black/60 border border-zinc-800 pl-8 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500 min-h-[38px]"
                />
              </div>

              {activeClass && (
                <button
                  onClick={() => setShowLearnerForm((v) => !v)}
                  className="silver-cta inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Add Learner
                </button>
              )}
            </div>
          </div>

          {showLearnerForm && activeClass && (
            <form
              onSubmit={handleAddLearner}
              className="grid sm:grid-cols-12 gap-3 border-t border-zinc-800 pt-4"
            >
              <input
                type="text"
                required
                placeholder="Code (e.g. STU-101)"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                className="sm:col-span-3 rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
              />
              <input
                type="text"
                required
                placeholder="Learner Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="sm:col-span-4 rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
              />
              <input
                type="text"
                placeholder="Notes (optional)"
                value={learnerNotes}
                onChange={(e) => setLearnerNotes(e.target.value)}
                className="sm:col-span-3 rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
              />
              <button
                type="submit"
                disabled={savingLearner}
                className="sm:col-span-2 silver-cta rounded-xl px-3 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingLearner ? 'Adding...' : 'Save'}
              </button>
            </form>
          )}

          {!activeClass ? (
            <div className="py-10 text-center text-sm text-zinc-400">
              Select or create a classroom to manage learners.
            </div>
          ) : filteredLearners.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-400 space-y-3">
              <p>No learners found in {activeClass.name}.</p>
              <button
                onClick={() => setShowLearnerForm(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add First Learner
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800 text-xs text-zinc-400">
                    <th className="py-2.5 pr-4 font-medium">Code</th>
                    <th className="py-2.5 pr-4 font-medium">Learner Name</th>
                    <th className="py-2.5 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-sm">
                  {filteredLearners.map((learner) => (
                    <tr key={learner.id} className="hover:bg-zinc-900/50 transition-colors">
                      <td className="py-3 pr-4 font-mono-tabular text-xs text-zinc-300">
                        {learner.studentCode}
                      </td>
                      <td className="py-3 pr-4 font-medium text-white">{learner.fullName}</td>
                      <td className="py-3 text-xs text-zinc-400">{learner.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Saved Marks Sheets, Excel Workbooks & Generated Tests */}
      <section className="glass-obsidian rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Saved Assessments &amp; Workbooks</h2>
            <p className="text-xs text-zinc-400">
              All saved mark sheets and tests are available offline and exportable to Excel or PDF anytime.
            </p>
          </div>
        </div>

        {classAssessments.length === 0 ? (
          <div className="py-8 text-center text-sm text-zinc-400">
            No saved assessments for this class yet. Scan marks, create an Excel workbook, or generate a test to save it here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 text-xs text-zinc-400">
                  <th className="py-2.5 pr-4 font-medium">Title</th>
                  <th className="py-2.5 pr-4 font-medium">Type</th>
                  <th className="py-2.5 pr-4 font-medium">Subject</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Items</th>
                  <th className="py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-sm">
                {classAssessments.map((item) => {
                  const clsName = classes.find((c) => c.id === item.classId)?.name || 'Classroom';
                  const itemCount =
                    item.type === 'generated_test'
                      ? `${item.questions?.length || 0} Qs`
                      : `${item.entries?.length || 0} rows`;
                  return (
                    <tr key={item.id} className="hover:bg-zinc-900/50 transition-colors">
                      <td className="py-3 pr-4 font-medium text-white">{item.title}</td>
                      <td className="py-3 pr-4 text-xs text-zinc-400">
                        {item.type === 'generated_test'
                          ? 'Test Paper'
                          : item.type === 'excel_workbook'
                            ? 'Excel Workbook'
                            : 'Marks Sheet'}
                      </td>
                      <td className="py-3 pr-4 text-xs text-zinc-300">{item.subject}</td>
                      <td className="py-3 pr-4 text-xs font-mono-tabular text-zinc-300 text-right">
                        {itemCount}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {item.type === 'generated_test' ? (
                            <>
                              <button
                                onClick={() => onNavigateTab('tests', item)}
                                className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                              >
                                Open
                              </button>
                              <button
                                onClick={() =>
                                  exportTestToPdf({
                                    title: item.title,
                                    subject: item.subject,
                                    gradeLevel: item.gradeLevel || 'General',
                                    instructions: item.instructions || 'Answer all questions.',
                                    durationMinutes: 45,
                                    totalMarks: item.maxScore,
                                    questions: item.questions || [],
                                    includeAnswerKey: false,
                                  })
                                }
                                className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                              >
                                PDF
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => onNavigateTab('excel', item)}
                                className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() =>
                                  exportMarksToExcel({
                                    title: item.title,
                                    subject: item.subject,
                                    className: clsName,
                                    entries: item.entries || [],
                                  })
                                }
                                className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                              >
                                .xlsx
                              </button>
                              <button
                                onClick={() =>
                                  exportMarksToPdf({
                                    title: item.title,
                                    subject: item.subject,
                                    className: clsName,
                                    entries: item.entries || [],
                                  })
                                }
                                className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                              >
                                PDF
                              </button>
                            </>
                          )}
                          {confirmDeleteId === item.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={deletingId === item.id}
                                onClick={() => void handleConfirmDeleteAssessment(item.id)}
                                className="rounded-lg border border-red-400/50 bg-red-950/70 px-2 py-1 text-[11px] font-semibold text-red-200 hover:bg-red-900/70 cursor-pointer disabled:opacity-50"
                              >
                                {deletingId === item.id ? 'Deleting...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              aria-label={`Delete ${item.title}`}
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-800 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
