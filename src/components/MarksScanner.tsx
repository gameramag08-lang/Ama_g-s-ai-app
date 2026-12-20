import React, {useEffect, useRef, useState} from 'react';
import {
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  Plus,
  Save,
  ScanLine,
  StopCircle,
  Trash2,
  Upload,
  Volume2,
  WifiOff,
} from 'lucide-react';
import type {Assessment, Classroom, MarkEntry} from '../types/ama';
import {exportMarksToExcel} from '../lib/exports';
import {useNarrator} from '../context/NarratorContext';

interface MarksScannerProps {
  classes: Classroom[];
  selectedClassId: string;
  isOnline: boolean;
  getIdToken: () => Promise<string>;
  onSaveAssessment: (
    data: Omit<Assessment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onOpenInExcel: (entries: MarkEntry[], title: string) => void;
}

export const MarksScanner: React.FC<MarksScannerProps> = ({
  classes,
  selectedClassId,
  isOnline,
  getIdToken,
  onSaveAssessment,
  onOpenInExcel,
}) => {
  const {speak} = useNarrator();
  const activeClass = classes.find((c) => c.id === selectedClassId) || classes[0] || null;
  const [title, setTitle] = useState('Mid-Term Marks Sheet');
  const [maxScore, setMaxScore] = useState(100);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState('image/jpeg');
  const [cameraActive, setCameraActive] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [rows, setRows] = useState<MarkEntry[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);
  const cameraRequestRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cameraRequestRef.current += 1;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const stopCamera = () => {
    cameraRequestRef.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setErrorMsg('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Camera is unavailable in this browser or context. Use Photo Upload instead.');
      return;
    }
    const reqId = ++cameraRequestRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: {ideal: 'environment'}, width: {ideal: 1600}, height: {ideal: 1200}},
        audio: false,
      });
      if (!mountedRef.current || cameraRequestRef.current !== reqId) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current && streamRef.current === stream) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorMsg(
        err instanceof Error
          ? `Camera unavailable (${err.message}). Use Photo Upload or Mobile Camera Capture below.`
          : 'Camera permission denied. Use Photo Upload instead.'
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
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setPreviewDataUrl(dataUrl);
    setMimeType('image/jpeg');
    stopCamera();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    if (file.size > 16 * 1024 * 1024) {
      setErrorMsg('Image is too large (max 16 MB). Please take a standard photo or compress it first.');
      return;
    }
    setMimeType(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewDataUrl(reader.result);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Could not read the selected image file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const handleScanWithAI = async () => {
    if (!isOnline) {
      setErrorMsg('AI mark scanning requires an active internet connection.');
      return;
    }
    if (!previewDataUrl) {
      setErrorMsg('Capture or upload a mark sheet photo first.');
      return;
    }
    setScanning(true);
    setErrorMsg('');
    setStatusMsg('');

    try {
      const base64 = previewDataUrl.split(',')[1] || '';
      const token = await getIdToken();
      const res = await fetch('/api/ai/scan-marks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          assessmentTitle: title,
          maxScore,
        }),
      });
      const textBody = await res.text();
      let data: {
        error?: string;
        detectedTitle?: string;
        detectedMaxScore?: number;
        rows?: MarkEntry[];
        summaryNote?: string;
      } = {};
      try {
        data = JSON.parse(textBody);
      } catch {
        throw new Error(`Server returned an unexpected response (${res.status}).`);
      }
      if (!res.ok) {
        throw new Error(data.error || 'Failed to scan marks');
      }
      if (data.detectedTitle) setTitle(data.detectedTitle);
      if (typeof data.detectedMaxScore === 'number' && data.detectedMaxScore > 0) {
        setMaxScore(data.detectedMaxScore);
      }
      setRows(Array.isArray(data.rows) ? data.rows : []);
      setStatusMsg(
        data.summaryNote || `Extracted ${Array.isArray(data.rows) ? data.rows.length : 0} learner mark(s). Review and save below.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to scan image.');
    } finally {
      setScanning(false);
    }
  };

  const updateRow = (idx: number, patch: Partial<MarkEntry>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? {...r, ...patch} : r)));
  };

  const addEmptyRow = () => {
    setRows((prev) => [
      ...prev,
      {
        studentCode: `S-${String(prev.length + 1).padStart(2, '0')}`,
        studentName: '',
        score: 0,
        maxScore,
        confidence: 'high',
        notes: '',
      },
    ]);
  };

  const handleSave = async () => {
    if (!activeClass) {
      setErrorMsg('Create or select a classroom in the Teacher Dashboard first.');
      return;
    }
    if (rows.length === 0) {
      setErrorMsg('Add or scan at least one learner mark before saving.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const cleanedRows = rows.map((r, idx) => ({
        ...r,
        studentCode: r.studentCode.trim() || `S-${String(idx + 1).padStart(2, '0')}`,
        studentName: r.studentName.trim() || `Learner ${idx + 1}`,
        score: Number.isFinite(Number(r.score)) ? Math.max(0, Number(r.score)) : 0,
        maxScore: Math.max(1, Math.min(1000, Number(r.maxScore) || Number(maxScore) || 100)),
      }));
      await onSaveAssessment({
        classId: activeClass.id,
        title: title.trim() || 'Scanned Marks Sheet',
        subject: activeClass.subject,
        gradeLevel: activeClass.gradeLevel,
        type: 'marks_sheet',
        status: 'published',
        maxScore: Math.max(1, Math.min(1000, Number(maxScore) || 100)),
        entries: cleanedRows,
      });
      setStatusMsg(
        isOnline
          ? `Saved to ${activeClass.name} and synced to cloud.`
          : `Saved offline for ${activeClass.name}. Will sync automatically when reconnected.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save assessment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-obsidian rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">Optical Marks Scanner</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Capture paper grade sheets with your phone, tablet, or desktop camera and convert them into structured mark registers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                speak(
                  'To use the Optical Marks Scanner, click Live Camera to capture a mark sheet photo or press Upload to choose an image. Next, click Scan and Extract Marks with AI. Verify any learner scores in the table, then save to your classroom or download an Excel workbook.',
                  'How to Use Marks Scanner',
                  true,
                  'marks_guide'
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
                AI Scan offline · Manual entry &amp; Excel export active
              </div>
            )}
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Camera / Upload Panel */}
          <div data-tour="scanner-capture" className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-zinc-800 bg-black/70 overflow-hidden aspect-[4/3] flex items-center justify-center relative">
              {cameraActive ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              ) : previewDataUrl ? (
                <img
                  src={previewDataUrl}
                  alt="Captured mark sheet"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center p-6 space-y-2">
                  <ScanLine className="w-10 h-10 text-zinc-500 mx-auto" />
                  <p className="text-sm text-zinc-400">No sheet captured yet</p>
                  <p className="text-xs text-zinc-500">
                    Use Live Camera or Upload Photo on Windows, Android, or iPhone.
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
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="grid grid-cols-2 gap-3">
              {!cameraActive ? (
                <button
                  onClick={startCamera}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-zinc-100 hover:bg-zinc-800 transition min-h-[44px] cursor-pointer"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  Live Camera
                </button>
              ) : (
                <button
                  onClick={capturePhoto}
                  className="silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  Capture Frame
                </button>
              )}

              {cameraActive ? (
                <button
                  onClick={stopCamera}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-zinc-200 hover:bg-zinc-800 transition min-h-[44px] cursor-pointer"
                >
                  <StopCircle className="w-4 h-4 shrink-0" />
                  Stop Camera
                </button>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-zinc-100 hover:bg-zinc-800 transition min-h-[44px] cursor-pointer"
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  Upload / Snap
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs text-zinc-400 mb-1">Assessment Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-zinc-400"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Max Score</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={maxScore}
                  onChange={(e) => setMaxScore(Number(e.target.value) || 100)}
                  className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-sm font-mono-tabular text-white focus:outline-none focus:border-zinc-400"
                />
              </div>
            </div>

            <button
              onClick={handleScanWithAI}
              disabled={!isOnline || !previewDataUrl || scanning}
              className="silver-cta w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition min-h-[46px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <ScanLine className="w-4 h-4 shrink-0" />
              {!isOnline
                ? 'AI Scanning Requires Internet'
                : scanning
                  ? 'Extracting Marks with AMA_G AI...'
                  : 'Scan & Extract Marks with AI'}
            </button>

            {errorMsg && (
              <div className="rounded-xl border border-red-500/30 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
                {errorMsg}
              </div>
            )}
            {statusMsg && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-3.5 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}
          </div>

          {/* Extracted Table */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">Extracted Mark Register</h2>
                <p className="text-xs text-zinc-400">
                  Verify or manually add learner marks before saving or exporting.
                </p>
              </div>
              <button
                onClick={addEmptyRow}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 cursor-pointer min-h-[40px]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Row
              </button>
            </div>

            {rows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-800 p-10 text-center space-y-2">
                <p className="text-sm text-zinc-400">No scanned entries yet.</p>
                <p className="text-xs text-zinc-500">
                  Capture a sheet and run AI extraction, or click &ldquo;Add Row&rdquo; to enter marks manually offline.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-zinc-800/80 rounded-2xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-800 bg-zinc-900/60 text-xs text-zinc-400">
                      <th className="py-2.5 px-3 font-medium">Code</th>
                      <th className="py-2.5 px-3 font-medium">Learner Name</th>
                      <th className="py-2.5 px-3 font-medium w-24">Score</th>
                      <th className="py-2.5 px-3 font-medium w-24">Max</th>
                      <th className="py-2.5 px-3 font-medium">Confidence</th>
                      <th className="py-2.5 px-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70 text-sm">
                    {rows.map((row, idx) => (
                      <tr key={idx}>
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
                            placeholder="Learner name"
                            className="w-full min-w-[140px] rounded-lg bg-black/50 border border-zinc-800 px-2.5 py-1.5 text-xs text-white"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min={0}
                            max={1000}
                            value={row.score}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              updateRow(idx, {score: Number.isFinite(v) ? Math.max(0, v) : 0});
                            }}
                            className="w-20 rounded-lg bg-black/50 border border-zinc-800 px-2 py-1.5 text-xs font-mono-tabular text-white"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min={1}
                            max={1000}
                            value={row.maxScore}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              updateRow(idx, {maxScore: Number.isFinite(v) && v >= 1 ? Math.min(1000, v) : 1});
                            }}
                            className="w-20 rounded-lg bg-black/50 border border-zinc-800 px-2 py-1.5 text-xs font-mono-tabular text-zinc-300"
                          />
                        </td>
                        <td className="p-2 text-xs text-zinc-400 capitalize">
                          {row.confidence || 'high'}
                        </td>
                        <td className="p-2 text-right">
                          <button
                            onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove row"
                            className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={handleSave}
                disabled={saving || rows.length === 0}
                className="silver-cta inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer disabled:opacity-45"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save to Classroom'}
              </button>

              <button
                onClick={() =>
                  exportMarksToExcel({
                    title,
                    subject: activeClass?.subject || 'General',
                    className: activeClass?.name || 'Classroom',
                    entries: rows,
                  })
                }
                disabled={rows.length === 0}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-100 hover:bg-zinc-800 min-h-[44px] cursor-pointer disabled:opacity-45"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Download .xlsx
              </button>

              <button
                onClick={() => onOpenInExcel(rows, title)}
                disabled={rows.length === 0}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-100 hover:bg-zinc-800 min-h-[44px] cursor-pointer disabled:opacity-45"
              >
                Open in Excel Studio
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
