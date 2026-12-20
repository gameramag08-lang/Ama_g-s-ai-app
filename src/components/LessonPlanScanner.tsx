import React, {useEffect, useRef, useState} from 'react';
import {
  Camera,
  CheckCircle2,
  Eye,
  FileDown,
  FileText,
  ImagePlus,
  LayoutTemplate,
  Plus,
  RefreshCw,
  Save,
  ScanLine,
  Sparkles,
  StopCircle,
  Trash2,
  Upload,
  Volume2,
  WifiOff,
} from 'lucide-react';
import type {AINote, Classroom, LessonPlanLayoutDocument, LessonPlanSection} from '../types/ama';
import {exportLessonPlanToPdf} from '../lib/exports';
import {useNarrator} from '../context/NarratorContext';

interface LessonPlanScannerProps {
  activeClass: Classroom | null;
  isOnline: boolean;
  getIdToken: () => Promise<string>;
  onSaveNote: (data: {
    title: string;
    category: AINote['category'];
    content: string;
  }) => Promise<void>;
  loadedLayoutFromNote?: LessonPlanLayoutDocument | null;
}

const SAMPLE_LAYOUT: LessonPlanLayoutDocument = {
  documentTitle: 'Lesson Plan Template',
  schoolHeader: 'School / Department Header',
  hasSchoolLogo: false,
  pageOrientation: 'portrait',
  fontStyle: 'sans',
  borderStyle: 'grid',
  spacingStyle: 'standard',
  sections: [
    {
      id: 'sec-meta',
      kind: 'metadata_grid',
      heading: 'Lesson Details',
      columns: 4,
      columnWidths: [25, 25, 25, 25],
      tableHeaders: ['Subject', 'Grade / Class', 'Date', 'Duration'],
      tableRows: [['Mathematics', 'Grade 10', 'Term 1', '45 Minutes']],
    },
    {
      id: 'sec-obj',
      kind: 'text_section',
      heading: 'Learning Objectives',
      columns: 1,
      bodyText: '1. Identify key concepts.\n2. Apply steps in guided practice.',
    },
    {
      id: 'sec-phases',
      kind: 'table',
      heading: 'Lesson Stages & Activities',
      columns: 3,
      columnWidths: [20, 45, 35],
      tableHeaders: ['Time / Stage', 'Teacher & Learner Activities', 'Resources / Assessment'],
      tableRows: [
        ['0 - 10 min\nIntroduction', 'Recap prior knowledge with quick starter questions.', 'Board & starter cards'],
        ['10 - 30 min\nDevelopment', 'Worked examples followed by paired practice.', 'Workbook exercises'],
        ['30 - 45 min\nConclusion', 'Exit check and homework assignment.', 'Exit slip'],
      ],
    },
  ],
};

function formatLayoutToReadableNote(layout: LessonPlanLayoutDocument): string {
  const lines: string[] = [];
  if (layout.schoolHeader) lines.push(layout.schoolHeader);
  lines.push(layout.documentTitle || 'Lesson Plan');
  lines.push(
    `[Layout: ${layout.pageOrientation} | Font: ${layout.fontStyle} | Borders: ${layout.borderStyle}]`
  );
  lines.push('');

  for (const sec of layout.sections) {
    lines.push(`## ${sec.heading}`);
    if (sec.tableHeaders && sec.tableHeaders.length > 0) {
      lines.push(`| ${sec.tableHeaders.join(' | ')} |`);
    }
    if (sec.tableRows && sec.tableRows.length > 0) {
      for (const row of sec.tableRows) {
        lines.push(`| ${row.join(' | ')} |`);
      }
    }
    if (sec.bodyText) {
      lines.push(sec.bodyText);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export const LessonPlanScanner: React.FC<LessonPlanScannerProps> = ({
  activeClass,
  isOnline,
  getIdToken,
  onSaveNote,
  loadedLayoutFromNote,
}) => {
  const {speak} = useNarrator();

  const [fileName, setFileName] = useState('');
  const [mimeType, setMimeType] = useState('');
  const [fileDataUrl, setFileDataUrl] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [layout, setLayout] = useState<LessonPlanLayoutDocument | null>(
    loadedLayoutFromNote || null
  );
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');

  // Generate New Lesson Using Same Original Layout inputs
  const [newTopic, setNewTopic] = useState('');
  const [newGrade, setNewGrade] = useState(activeClass?.gradeLevel || '');
  const [newDuration, setNewDuration] = useState('45 Minutes');
  const [newInstructions, setNewInstructions] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);
  const cameraReqRef = useRef(0);

  useEffect(() => {
    if (loadedLayoutFromNote) {
      setLayout(loadedLayoutFromNote);
    }
  }, [loadedLayoutFromNote]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cameraReqRef.current += 1;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const stopCamera = () => {
    cameraReqRef.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setErrorMsg('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Camera is unavailable in this browser. Upload a lesson plan photo, PDF, or Word document instead.');
      return;
    }
    const reqId = ++cameraReqRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: {ideal: 'environment'}, width: {ideal: 1600}, height: {ideal: 1200}},
        audio: false,
      });
      if (!mountedRef.current || cameraReqRef.current !== reqId) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current && streamRef.current === stream) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorMsg(
        err instanceof Error
          ? `Camera unavailable (${err.message}). Upload a lesson plan photo, PDF, or Word document instead.`
          : 'Camera permission denied. Upload a file instead.'
      );
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    setFileDataUrl(dataUrl);
    setMimeType('image/jpeg');
    setFileName(`lesson_plan_capture_${Date.now()}.jpg`);
    stopCamera();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setStatusMsg('');

    const lower = file.name.toLowerCase();
    if (lower.endsWith('.doc') && !lower.endsWith('.docx')) {
      setErrorMsg(
        'Legacy binary .doc files are not directly readable. Please save as .docx, PDF, or take a clear photo of the page.'
      );
      return;
    }
    if (file.size > 16 * 1024 * 1024) {
      setErrorMsg('File exceeds 16 MB. Please compress the file or upload a smaller scan.');
      return;
    }

    setFileName(file.name);
    setMimeType(file.type || '');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFileDataUrl(reader.result);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Could not read the selected file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !layout) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Logo image exceeds 5 MB. Please upload a smaller school crest.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLayout({...layout, hasSchoolLogo: true, customLogoDataUrl: reader.result});
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExtractLayout = async () => {
    if (!isOnline) {
      setErrorMsg('Smart Lesson Plan scanning requires an active internet connection.');
      return;
    }
    if (!fileDataUrl) {
      setErrorMsg('Take a photograph or upload a PDF, Word (.docx), or image first.');
      return;
    }

    setScanning(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const base64 = fileDataUrl.split(',')[1] || '';
      const token = await getIdToken();
      const res = await fetch('/api/ai/scan-lesson-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fileBase64: base64,
          mimeType,
          fileName,
        }),
      });
      const rawText = await res.text();
      let data: {layout?: LessonPlanLayoutDocument; error?: string} = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(`Server returned an unexpected response (${res.status}).`);
      }
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze lesson plan layout.');
      }
      if (data.layout) {
        setLayout(data.layout as LessonPlanLayoutDocument);
        const msg = `Extracted ${data.layout.sections?.length || 0} sections preserving ${data.layout.pageOrientation} layout and ${data.layout.borderStyle} table structure.`;
        setStatusMsg(msg);
        speak(msg, 'Lesson Plan Layout Extracted');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to scan lesson plan.'
      );
    } finally {
      setScanning(false);
    }
  };

  const handleRegenerateWithSameLayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setErrorMsg('Generating a new lesson plan requires an active internet connection.');
      return;
    }
    if (!layout) {
      setErrorMsg('Scan or load a lesson plan template first.');
      return;
    }
    if (!newTopic.trim()) {
      setErrorMsg('Enter the new lesson topic you want to generate.');
      return;
    }

    setRegenerating(true);
    setErrorMsg('');
    setStatusMsg('');

    try {
      const token = await getIdToken();
      const preservedLogo = layout.customLogoDataUrl;
      const cleanLayoutForPrompt = {...layout, customLogoDataUrl: undefined};
      const res = await fetch('/api/ai/regenerate-lesson-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          layout: cleanLayoutForPrompt,
          newTopic: newTopic.trim(),
          newGradeLevel: newGrade.trim(),
          newDuration: newDuration.trim(),
          instructions: newInstructions.trim(),
        }),
      });
      const rawText = await res.text();
      let data: {layout?: LessonPlanLayoutDocument; error?: string} = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(`Server returned an unexpected response (${res.status}).`);
      }
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate lesson plan.');
      }
      if (data.layout) {
        setLayout({
          ...(data.layout as LessonPlanLayoutDocument),
          customLogoDataUrl: preservedLogo,
        });
        const msg =
          'Generated your new lesson plan while preserving the exact original layout, columns, rows, and section order.';
        setStatusMsg(msg);
        speak(msg, 'New Lesson Plan Ready');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to regenerate lesson plan.'
      );
    } finally {
      setRegenerating(false);
    }
  };

  const handleSaveToLibrary = async () => {
    if (!layout) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const serialized = `<!--AMA_G_LAYOUT_JSON:${JSON.stringify({...layout, customLogoDataUrl: undefined})}-->\n${formatLayoutToReadableNote(layout)}`;
      await onSaveNote({
        title: `Lesson Layout: ${layout.documentTitle || 'Lesson Plan'}`.slice(0, 150),
        category: 'lesson',
        content: serialized.slice(0, 39500),
      });
      setStatusMsg(
        isOnline
          ? 'Saved layout-preserved lesson plan to your Notes Library.'
          : 'Saved offline. Will sync to your Notes Library when reconnected.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save lesson plan right now.'
      );
    } finally {
      setSaving(false);
    }
  };

  const updateSection = (idx: number, patch: Partial<LessonPlanSection>) => {
    if (!layout) return;
    setLayout({
      ...layout,
      sections: layout.sections.map((s, i) => (i === idx ? {...s, ...patch} : s)),
    });
  };

  const updateCell = (secIdx: number, rowIdx: number, colIdx: number, value: string) => {
    if (!layout) return;
    const sec = layout.sections[secIdx];
    const rows = (sec.tableRows || []).map((r, rI) =>
      rI === rowIdx ? r.map((c, cI) => (cI === colIdx ? value : c)) : r
    );
    updateSection(secIdx, {tableRows: rows});
  };

  const updateHeader = (secIdx: number, colIdx: number, value: string) => {
    if (!layout) return;
    const sec = layout.sections[secIdx];
    const headers = (sec.tableHeaders || []).map((h, i) => (i === colIdx ? value : h));
    updateSection(secIdx, {tableHeaders: headers});
  };

  const addTableRow = (secIdx: number) => {
    if (!layout) return;
    const sec = layout.sections[secIdx];
    const cols = Math.max(sec.tableHeaders?.length || 0, sec.columns || 1);
    const emptyRow = Array.from({length: cols}, () => '');
    updateSection(secIdx, {tableRows: [...(sec.tableRows || []), emptyRow]});
  };

  const removeTableRow = (secIdx: number, rowIdx: number) => {
    if (!layout) return;
    const sec = layout.sections[secIdx];
    updateSection(secIdx, {
      tableRows: (sec.tableRows || []).filter((_, i) => i !== rowIdx),
    });
  };

  const isImagePreview = fileDataUrl && mimeType.startsWith('image/');

  const fontClass =
    layout?.fontStyle === 'serif'
      ? 'font-serif'
      : layout?.fontStyle === 'mono'
        ? 'font-mono'
        : 'font-sans';

  return (
    <div className="space-y-6">
      {/* Scanner Upload & Capture Panel */}
      <div data-tour="lesson-scanner-panel" className="rounded-2xl border border-zinc-800 bg-black/45 p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
              <LayoutTemplate className="w-4 h-4 text-zinc-200" />
              <span>Layout-Preserving Extraction</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white">
              Smart Lesson Plan Photo &amp; Document Scanner
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
              Snap a photo of any printed or handwritten lesson plan, or upload a PDF or Word (.docx) file. AMA_G AI extracts every heading, table, column, and row—preserving your exact original layout.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                speak(
                  'To use the Smart Lesson Plan Photo Scanner, click Live Camera to photograph a printed or handwritten lesson plan, or upload a photo, PDF, or Word document. AMA_G AI extracts your exact tables, columns, headings, and orientation so you can edit or generate a new lesson keeping the exact same layout.',
                  'How to Upload & Scan a Lesson Plan',
                  true,
                  'lesson_upload_guide'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Guide Me
            </button>
            <button
              type="button"
              onClick={() => setLayout(SAMPLE_LAYOUT)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
            >
              Load Sample Layout
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Capture / File Preview */}
          <div className="lg:col-span-5 space-y-3">
            <div className="rounded-2xl border border-zinc-800 bg-black/75 aspect-[4/3] overflow-hidden flex items-center justify-center relative">
              {cameraActive ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              ) : isImagePreview ? (
                <img
                  src={fileDataUrl}
                  alt="Uploaded lesson plan"
                  className="w-full h-full object-contain"
                />
              ) : fileDataUrl ? (
                <div className="text-center p-6 space-y-2">
                  <FileText className="w-10 h-10 text-zinc-200 mx-auto" />
                  <p className="text-sm font-semibold text-white truncate max-w-[260px]">
                    {fileName}
                  </p>
                  <p className="text-xs text-zinc-400">
                    Document ready for layout extraction
                  </p>
                </div>
              ) : (
                <div className="text-center p-6 space-y-2">
                  <ScanLine className="w-10 h-10 text-zinc-500 mx-auto" />
                  <p className="text-sm text-zinc-300">
                    Capture or upload an existing lesson plan
                  </p>
                  <p className="text-xs text-zinc-500">
                    Supports printed pages, handwritten sheets, PDFs, and Word (.docx)
                  </p>
                </div>
              )}

              {(cameraActive || scanning) && (
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                  <div className="animate-scan-sweep w-full h-16 bg-gradient-to-b from-transparent via-white/25 to-transparent border-b border-zinc-200/80" />
                </div>
              )}
            </div>

            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileUpload}
              className="hidden"
            />
            <input
              ref={docInputRef}
              type="file"
              accept="image/*,.pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileUpload}
              className="hidden"
            />

            <div className="grid grid-cols-3 gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs font-medium text-zinc-100 hover:bg-zinc-800 min-h-[44px] cursor-pointer"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="silver-cta inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold min-h-[44px] cursor-pointer"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  Snap
                </button>
              )}

              {cameraActive ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[44px] cursor-pointer"
                >
                  <StopCircle className="w-4 h-4 shrink-0" />
                  Stop Camera
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs font-medium text-zinc-100 hover:bg-zinc-800 min-h-[44px] cursor-pointer"
                  >
                    <Camera className="w-4 h-4 shrink-0" />
                    Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => docInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs font-medium text-zinc-100 hover:bg-zinc-800 min-h-[44px] cursor-pointer"
                  >
                    <Upload className="w-4 h-4 shrink-0" />
                    PDF / Word
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleExtractLayout}
              disabled={!isOnline || !fileDataUrl || scanning}
              className="silver-cta w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold min-h-[46px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <ScanLine className="w-4 h-4 shrink-0" />
              {!isOnline
                ? 'Scanning Requires Internet'
                : scanning
                  ? 'Analyzing Original Layout...'
                  : 'Scan & Preserve Layout'}
            </button>
          </div>

          {/* Regenerate Using Original Layout Controls */}
          <div className="lg:col-span-7 space-y-4">
            <form
              onSubmit={handleRegenerateWithSameLayout}
              className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Generate New Lesson Plan With This Exact Layout
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Keeps your original headings, tables, columns, rows, borders, and orientation while writing new lesson content.
                  </p>
                </div>
                {!isOnline && <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />}
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-xs text-zinc-400 mb-1">New Topic / Subject Focus</label>
                  <input
                    type="text"
                    value={newTopic}
                    onChange={(e) => setNewTopic(e.target.value)}
                    placeholder="e.g. Photosynthesis & Light Reactions, or Solving Simultaneous Equations"
                    className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Grade / Class</label>
                  <input
                    type="text"
                    value={newGrade}
                    onChange={(e) => setNewGrade(e.target.value)}
                    placeholder="e.g. Grade 9"
                    className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Duration</label>
                  <input
                    type="text"
                    value={newDuration}
                    onChange={(e) => setNewDuration(e.target.value)}
                    className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Special Notes</label>
                  <input
                    type="text"
                    value={newInstructions}
                    onChange={(e) => setNewInstructions(e.target.value)}
                    placeholder="Optional differentiation..."
                    className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={!isOnline || !layout || regenerating || !newTopic.trim()}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-500 bg-zinc-100 text-zinc-950 px-5 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RefreshCw className={`w-4 h-4 ${regenerating ? 'animate-spin' : ''}`} />
                {regenerating
                  ? 'Regenerating in Original Layout...'
                  : 'Generate New Lesson Keeping Original Layout'}
              </button>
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
          </div>
        </div>
      </div>

      {/* Extracted & Editable Layout Workspace */}
      {layout && (
        <div className="rounded-2xl border border-zinc-800 bg-black/50 p-5 sm:p-6 space-y-6">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
            <div className="flex items-center gap-2 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
              <button
                type="button"
                onClick={() => setViewMode('edit')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold min-h-[38px] cursor-pointer transition ${
                  viewMode === 'edit' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Edit Extracted Structure
              </button>
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold min-h-[38px] cursor-pointer transition ${
                  viewMode === 'preview' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Exact Paper Preview
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                {layout.customLogoDataUrl ? 'Change School Logo' : 'Add School Logo'}
              </button>

              <button
                type="button"
                onClick={() => exportLessonPlanToPdf(layout)}
                className="silver-cta inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold min-h-[40px] cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                Download Layout PDF
              </button>

              <button
                type="button"
                onClick={handleSaveToLibrary}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save to Library'}
              </button>
            </div>
          </div>

          {/* Formatting & Layout Preservation Controls */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-zinc-400 mb-1">Page Orientation</label>
              <select
                value={layout.pageOrientation}
                onChange={(e) =>
                  setLayout({
                    ...layout,
                    pageOrientation: e.target.value as LessonPlanLayoutDocument['pageOrientation'],
                  })
                }
                className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2 text-white"
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Borders</label>
              <select
                value={layout.borderStyle}
                onChange={(e) =>
                  setLayout({
                    ...layout,
                    borderStyle: e.target.value as LessonPlanLayoutDocument['borderStyle'],
                  })
                }
                className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2 text-white"
              >
                <option value="grid">Full Grid Borders</option>
                <option value="boxed">Boxed Sections</option>
                <option value="minimal">Clean Lines</option>
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Typography</label>
              <select
                value={layout.fontStyle}
                onChange={(e) =>
                  setLayout({
                    ...layout,
                    fontStyle: e.target.value as LessonPlanLayoutDocument['fontStyle'],
                  })
                }
                className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2 text-white"
              >
                <option value="sans">Modern Sans</option>
                <option value="serif">Academic Serif</option>
                <option value="mono">Structured Mono</option>
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Row Spacing</label>
              <select
                value={layout.spacingStyle}
                onChange={(e) =>
                  setLayout({
                    ...layout,
                    spacingStyle: e.target.value as LessonPlanLayoutDocument['spacingStyle'],
                  })
                }
                className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2 text-white"
              >
                <option value="compact">Compact</option>
                <option value="standard">Standard</option>
                <option value="relaxed">Relaxed</option>
              </select>
            </div>
          </div>

          {viewMode === 'edit' ? (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">School / Department Header</label>
                  <input
                    type="text"
                    value={layout.schoolHeader}
                    onChange={(e) => setLayout({...layout, schoolHeader: e.target.value})}
                    className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Document Title</label>
                  <input
                    type="text"
                    value={layout.documentTitle}
                    onChange={(e) => setLayout({...layout, documentTitle: e.target.value})}
                    className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3.5 py-2 text-sm font-semibold text-white"
                  />
                </div>
              </div>

              {layout.sections.map((section, secIdx) => {
                const isTableLike =
                  section.kind === 'table' ||
                  section.kind === 'metadata_grid' ||
                  section.kind === 'signature_row';

                return (
                  <div
                    key={section.id || secIdx}
                    className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <input
                        type="text"
                        value={section.heading}
                        onChange={(e) => updateSection(secIdx, {heading: e.target.value})}
                        className="flex-1 min-w-[200px] rounded-xl bg-black/60 border border-zinc-700 px-3 py-1.5 text-sm font-bold text-white"
                      />
                      <span className="text-[11px] font-mono-tabular text-zinc-500">
                        {section.kind} · {section.columns} col(s)
                      </span>
                    </div>

                    {isTableLike && (section.tableHeaders || section.tableRows) ? (
                      <div className="space-y-3 overflow-x-auto">
                        <table className="w-full border-collapse text-left">
                          {section.tableHeaders && section.tableHeaders.length > 0 && (
                            <thead>
                              <tr>
                                {section.tableHeaders.map((h, colIdx) => (
                                  <th key={colIdx} className="p-1.5 border border-zinc-800 bg-zinc-900/70">
                                    <input
                                      type="text"
                                      value={h}
                                      onChange={(e) => updateHeader(secIdx, colIdx, e.target.value)}
                                      className="w-full min-w-[110px] bg-transparent text-xs font-semibold text-zinc-200 focus:outline-none"
                                    />
                                  </th>
                                ))}
                                <th className="w-10 border border-zinc-800 bg-zinc-900/70"></th>
                              </tr>
                            </thead>
                          )}
                          <tbody>
                            {(section.tableRows || []).map((row, rowIdx) => (
                              <tr key={rowIdx}>
                                {row.map((cell, colIdx) => (
                                  <td key={colIdx} className="p-1.5 border border-zinc-800 align-top">
                                    <textarea
                                      rows={2}
                                      value={cell}
                                      onChange={(e) =>
                                        updateCell(secIdx, rowIdx, colIdx, e.target.value)
                                      }
                                      className="w-full min-w-[120px] bg-transparent text-xs text-zinc-200 focus:outline-none resize-y"
                                    />
                                  </td>
                                ))}
                                <td className="p-1.5 border border-zinc-800 text-center align-middle">
                                  <button
                                    type="button"
                                    onClick={() => removeTableRow(secIdx, rowIdx)}
                                    aria-label="Remove row"
                                    className="text-zinc-500 hover:text-red-400 cursor-pointer p-1"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <button
                          type="button"
                          onClick={() => addTableRow(secIdx)}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Row
                        </button>
                      </div>
                    ) : (
                      <textarea
                        rows={4}
                        value={section.bodyText || ''}
                        onChange={(e) => updateSection(secIdx, {bodyText: e.target.value})}
                        className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-200 leading-relaxed"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            /* Exact Paper Layout Preview */
            <div className="overflow-x-auto pb-2">
              <div
                className={`mx-auto bg-white text-zinc-900 rounded-xl shadow-2xl p-6 sm:p-10 space-y-5 ${fontClass} ${
                  layout.pageOrientation === 'landscape' ? 'max-w-5xl min-w-[760px]' : 'max-w-3xl'
                }`}
              >
                <div
                  className={`flex items-center gap-4 pb-4 ${
                    layout.borderStyle !== 'minimal' ? 'border-b-2 border-zinc-800' : 'border-b border-zinc-300'
                  }`}
                >
                  {layout.customLogoDataUrl ? (
                    <img
                      src={layout.customLogoDataUrl}
                      alt="School Crest"
                      className="w-14 h-14 object-contain shrink-0"
                    />
                  ) : layout.hasSchoolLogo ? (
                    <div className="w-14 h-14 rounded-lg border border-dashed border-zinc-400 flex items-center justify-center text-[10px] text-zinc-500 text-center p-1 shrink-0">
                      {layout.logoCaption || 'School Logo'}
                    </div>
                  ) : null}
                  <div>
                    {layout.schoolHeader && (
                      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
                        {layout.schoolHeader}
                      </p>
                    )}
                    <h3 className="text-xl font-bold text-zinc-950">{layout.documentTitle}</h3>
                  </div>
                </div>

                {layout.sections.map((section, sIdx) => {
                  const padClass =
                    layout.spacingStyle === 'compact'
                      ? 'p-1.5 text-xs'
                      : layout.spacingStyle === 'relaxed'
                        ? 'p-3 text-sm'
                        : 'p-2.5 text-xs';
                  const cellBorder =
                    layout.borderStyle === 'minimal'
                      ? 'border-b border-zinc-300'
                      : 'border border-zinc-700';

                  return (
                    <div key={section.id || sIdx} className="space-y-1.5">
                      {section.heading && (
                        <div
                          className={`font-bold text-sm text-zinc-900 ${
                            layout.borderStyle === 'grid'
                              ? 'bg-zinc-200 border border-zinc-700 px-2.5 py-1'
                              : layout.borderStyle === 'boxed'
                                ? 'bg-zinc-100 border border-zinc-400 px-2.5 py-1'
                                : 'border-b border-zinc-400 pb-0.5'
                          }`}
                        >
                          {section.heading}
                        </div>
                      )}

                      {(section.tableHeaders?.length || section.tableRows?.length) ? (
                        <table className="w-full border-collapse table-fixed">
                          {section.tableHeaders && section.tableHeaders.length > 0 && (
                            <thead>
                              <tr className="bg-zinc-100">
                                {section.tableHeaders.map((h, i) => (
                                  <th
                                    key={i}
                                    style={
                                      section.columnWidths?.[i]
                                        ? {width: `${section.columnWidths[i]}%`}
                                        : undefined
                                    }
                                    className={`${cellBorder} ${padClass} font-bold text-left text-zinc-900`}
                                  >
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                          )}
                          <tbody>
                            {(section.tableRows || []).map((row, rIdx) => (
                              <tr key={rIdx}>
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className={`${cellBorder} ${padClass} align-top whitespace-pre-wrap text-zinc-800`}
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : (
                        <div
                          className={`${padClass} whitespace-pre-wrap text-zinc-800 ${
                            layout.borderStyle !== 'minimal' ? 'border border-zinc-700' : ''
                          }`}
                        >
                          {section.bodyText}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
