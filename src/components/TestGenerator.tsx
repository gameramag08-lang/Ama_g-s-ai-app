import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Eye,
  FileText,
  FileUp,
  ImagePlus,
  LayoutGrid,
  ListFilter,
  Loader2,
  Plus,
  Printer,
  Save,
  Sparkles,
  StopCircle,
  Trash2,
  Upload,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  Assessment,
  Classroom,
  ExtractedCurriculum,
  TestFocusMode,
  TestQuestion,
  TestQuestionType,
} from '../types/ama';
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

interface CurriculumFileItem {
  id: string;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  kind: 'image' | 'pdf' | 'doc';
}

const STANDARD_SUBJECTS: {name: string; shortTag: string}[] = [
  {name: 'Mathematics', shortTag: 'STEM'},
  {name: 'English', shortTag: 'Languages'},
  {name: 'Afrikaans', shortTag: 'Languages'},
  {name: 'Natural Science', shortTag: 'Science'},
  {name: 'Social Studies', shortTag: 'Humanities'},
  {name: 'Geography', shortTag: 'Humanities'},
  {name: 'History', shortTag: 'Humanities'},
  {name: 'Agriculture', shortTag: 'Applied'},
  {name: 'Entrepreneurship', shortTag: 'Commerce'},
  {name: 'Business Studies', shortTag: 'Commerce'},
  {name: 'Physical Science', shortTag: 'Science'},
  {name: 'Life Science', shortTag: 'Science'},
  {name: 'Computer Studies', shortTag: 'Tech'},
  {name: 'Information and Communication Technology (ICT)', shortTag: 'Tech'},
  {name: 'Accounting', shortTag: 'Commerce'},
  {name: 'Economics', shortTag: 'Commerce'},
  {name: 'Life Skills', shortTag: 'Guidance'},
  {name: 'Religious and Moral Education', shortTag: 'Values'},
];

const GRADE_PRESETS = [
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
  'AS / A-Level',
  'College / Tertiary',
];

const QUESTION_TYPE_OPTIONS: {label: string; value: TestQuestionType}[] = [
  {label: 'Multiple Choice', value: 'multiple_choice'},
  {label: 'Short Answer', value: 'short_answer'},
  {label: 'Problem Solving', value: 'problem_solving'},
  {label: 'True / False', value: 'true_false'},
  {label: 'Structured Essay', value: 'essay'},
];

type OutputViewTab = 'preview' | 'memorandum' | 'edit';

function getDraftMetaKey(title: string, subject: string): string {
  return `amag_test_meta_v1_${subject}_${title}`.slice(0, 120);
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

  // Focus mode
  const [generatorFocus, setGeneratorFocus] = useState<TestFocusMode>(focusMode);

  // Subject selection (18 standard subjects + custom)
  const initialSubject = initialAssessment?.subject || activeClass?.subject || 'Mathematics';
  const isInitialStandard = STANDARD_SUBJECTS.some(
    (s) => s.name.toLowerCase() === initialSubject.toLowerCase()
  );
  const [subjectViewMode, setSubjectViewMode] = useState<'cards' | 'dropdown'>('cards');
  const [isCustomSubject, setIsCustomSubject] = useState(!isInitialStandard);
  const [customSubjectInput, setCustomSubjectInput] = useState(
    !isInitialStandard ? initialSubject : ''
  );
  const [subject, setSubject] = useState(initialSubject);

  // Curriculum upload + Camera OCR state
  const [curriculumFiles, setCurriculumFiles] = useState<CurriculumFileItem[]>([]);
  const [curriculumCameraOpen, setCurriculumCameraOpen] = useState(false);
  const [extractingCurriculum, setExtractingCurriculum] = useState(false);
  const [extractedCurriculum, setExtractedCurriculum] = useState<ExtractedCurriculum | null>(null);
  const [selectedCurriculumTopics, setSelectedCurriculumTopics] = useState<string[]>([]);
  const curriculumVideoRef = useRef<HTMLVideoElement | null>(null);
  const curriculumStreamRef = useRef<MediaStream | null>(null);
  const curriculumFileInputRef = useRef<HTMLInputElement | null>(null);
  const curriculumImageInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);
  const curriculumCamReqRef = useRef(0);

  // Generation settings
  const [schoolName, setSchoolName] = useState('');
  const [gradeLevel, setGradeLevel] = useState(
    initialAssessment?.gradeLevel || activeClass?.gradeLevel || 'Grade 10'
  );
  const [topic, setTopic] = useState('Linear Equations & Inequalities');
  const [difficulty, setDifficulty] = useState('Balanced');
  const [targetTotalMarks, setTargetTotalMarks] = useState(initialAssessment?.maxScore || 40);
  const [questionCount, setQuestionCount] = useState(
    initialAssessment?.questions?.length || 8
  );
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([
    'Multiple Choice',
    'Short Answer',
    'Problem Solving',
  ]);
  const [customInstructions, setCustomInstructions] = useState(
    initialAssessment?.instructions ||
      'Read all instructions carefully. Show all working clearly where marks are awarded for method.'
  );
  const [markingGuidelinesInput, setMarkingGuidelinesInput] = useState(
    'Award method marks for correct steps even where the final value differs due to earlier rounding.'
  );

  // Generated test & workspace output state
  const [testTitle, setTestTitle] = useState(initialAssessment?.title || '');
  const [instructions, setInstructions] = useState(
    initialAssessment?.instructions ||
      'Read all instructions carefully. Show all working clearly.'
  );
  const [markingGuidelines, setMarkingGuidelines] = useState(
    'Award marks strictly as allocated per question and accept valid alternative reasoning.'
  );
  const [questions, setQuestions] = useState<TestQuestion[]>(initialAssessment?.questions || []);
  const [outputTab, setOutputTab] = useState<OutputViewTab>(
    focusMode === 'memorandum' ? 'memorandum' : 'preview'
  );

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    setGeneratorFocus(focusMode);
    if (focusMode === 'memorandum') {
      setOutputTab('memorandum');
    }
  }, [focusMode]);

  useEffect(() => {
    if (initialAssessment && initialAssessment.type === 'generated_test') {
      setTestTitle(initialAssessment.title);
      setSubject(initialAssessment.subject);
      const matched = STANDARD_SUBJECTS.some(
        (s) => s.name.toLowerCase() === initialAssessment.subject.toLowerCase()
      );
      setIsCustomSubject(!matched);
      if (!matched) setCustomSubjectInput(initialAssessment.subject);
      setGradeLevel(initialAssessment.gradeLevel || 'General');
      setInstructions(initialAssessment.instructions || 'Answer all questions clearly.');
      setCustomInstructions(initialAssessment.instructions || 'Answer all questions clearly.');
      setQuestions(initialAssessment.questions || []);
      setTargetTotalMarks(initialAssessment.maxScore);
      if (typeof window !== 'undefined') {
        try {
          const savedMeta = window.localStorage.getItem(
            getDraftMetaKey(initialAssessment.title, initialAssessment.subject)
          );
          if (savedMeta) {
            const parsed = JSON.parse(savedMeta) as {
              schoolName?: string;
              durationMinutes?: number;
              markingGuidelines?: string;
            };
            if (parsed.schoolName) setSchoolName(parsed.schoolName);
            if (parsed.durationMinutes) setDurationMinutes(parsed.durationMinutes);
            if (parsed.markingGuidelines) setMarkingGuidelines(parsed.markingGuidelines);
          }
        } catch {
          // Ignore storage error
        }
      }
    }
  }, [initialAssessment]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      curriculumCamReqRef.current += 1;
      if (curriculumStreamRef.current) {
        curriculumStreamRef.current.getTracks().forEach((t) => t.stop());
        curriculumStreamRef.current = null;
      }
    };
  }, []);

  const computedTotalMarks = useMemo(() => {
    if (questions.length === 0) return targetTotalMarks;
    return questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
  }, [questions, targetTotalMarks]);

  const stopCurriculumCamera = () => {
    curriculumCamReqRef.current += 1;
    if (curriculumStreamRef.current) {
      curriculumStreamRef.current.getTracks().forEach((t) => t.stop());
      curriculumStreamRef.current = null;
    }
    setCurriculumCameraOpen(false);
  };

  const startCurriculumCamera = async () => {
    setErrorMsg('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Camera is unavailable in this browser. Upload curriculum images or PDFs instead.');
      return;
    }
    const reqId = ++curriculumCamReqRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: {ideal: 'environment'}, width: {ideal: 1600}, height: {ideal: 1200}},
        audio: false,
      });
      if (!mountedRef.current || curriculumCamReqRef.current !== reqId) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      curriculumStreamRef.current = stream;
      setCurriculumCameraOpen(true);
      window.setTimeout(() => {
        if (curriculumVideoRef.current && curriculumStreamRef.current === stream) {
          curriculumVideoRef.current.srcObject = stream;
        }
      }, 60);
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorMsg(
        err instanceof Error
          ? `Camera unavailable (${err.message}). Upload curriculum images or PDF files instead.`
          : 'Camera permission denied. Upload curriculum files instead.'
      );
    }
  };

  const captureCurriculumPage = () => {
    if (!curriculumVideoRef.current) return;
    if (curriculumFiles.length >= 6) {
      setErrorMsg('Maximum 6 curriculum pages or documents can be analyzed per batch.');
      return;
    }
    const video = curriculumVideoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCurriculumFiles((prev) => [
      ...prev,
      {
        id: `cur_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fileName: `Curriculum_Page_${prev.length + 1}.jpg`,
        mimeType: 'image/jpeg',
        dataUrl,
        kind: 'image',
      },
    ]);
    setStatusMsg(`Captured curriculum page ${curriculumFiles.length + 1}. Snap another or extract now.`);
  };

  const handleCurriculumFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setErrorMsg('');
    setStatusMsg('');

    const availableSlots = Math.max(0, 6 - curriculumFiles.length);
    const picked = Array.from(fileList).slice(0, availableSlots);
    if (picked.length === 0) {
      setErrorMsg('Maximum 6 curriculum files or photos are allowed at once.');
      e.target.value = '';
      return;
    }

    const loadedItems: CurriculumFileItem[] = [];
    for (const file of picked) {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.doc') && !lower.endsWith('.docx')) {
        setErrorMsg('Legacy .doc files are unsupported. Save as PDF, .docx, or take a page photo.');
        continue;
      }
      if (file.size > 14 * 1024 * 1024) {
        setErrorMsg(`"${file.name}" exceeds 14 MB. Please compress it or split pages before uploading.`);
        continue;
      }
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      if (!dataUrl) continue;
      const mime = file.type || (lower.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
      const kind: CurriculumFileItem['kind'] =
        mime === 'application/pdf' || lower.endsWith('.pdf')
          ? 'pdf'
          : mime.startsWith('image/')
            ? 'image'
            : 'doc';
      loadedItems.push({
        id: `cur_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fileName: file.name,
        mimeType: mime,
        dataUrl,
        kind,
      });
    }

    if (loadedItems.length > 0) {
      setCurriculumFiles((prev) => [...prev, ...loadedItems].slice(0, 6));
      setStatusMsg(`Added ${loadedItems.length} curriculum document(s). Ready to extract topics with AI.`);
    }
    e.target.value = '';
  };

  const handleExtractCurriculum = async () => {
    if (!isOnline) {
      setErrorMsg('Internet connection is required to analyze curriculum documents with AI & OCR.');
      return;
    }
    if (curriculumFiles.length === 0) {
      setErrorMsg('Upload PDFs/images or take photos of your curriculum pages first.');
      return;
    }
    stopCurriculumCamera();
    setExtractingCurriculum(true);
    setErrorMsg('');
    setStatusMsg('');

    try {
      const token = await getIdToken();
      const res = await fetch('/api/ai/extract-curriculum', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          subjectHint: subject,
          gradeHint: gradeLevel,
          files: curriculumFiles.map((f) => ({
            fileName: f.fileName,
            mimeType: f.mimeType,
            dataBase64: f.dataUrl.split(',')[1] || '',
          })),
        }),
      });
      const rawText = await res.text();
      let data: {curriculum?: ExtractedCurriculum; error?: string} = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(`Server returned an unexpected response (${res.status}).`);
      }
      if (!res.ok || !data.curriculum) {
        throw new Error(data.error || 'Could not extract curriculum details.');
      }

      setExtractedCurriculum(data.curriculum);
      const extractedTopicTitles = data.curriculum.topics.map((t) => t.title).filter(Boolean);
      setSelectedCurriculumTopics(extractedTopicTitles.slice(0, 3));
      if (extractedTopicTitles.length > 0) {
        setTopic(extractedTopicTitles.slice(0, 3).join(', '));
      }
      if (data.curriculum.detectedGradeLevel) {
        setGradeLevel(data.curriculum.detectedGradeLevel);
      }
      // Match detected subject to one of the 18 standard subjects if close
      const detectedSub = data.curriculum.detectedSubject?.trim();
      if (detectedSub) {
        const matched = STANDARD_SUBJECTS.find(
          (s) =>
            s.name.toLowerCase() === detectedSub.toLowerCase() ||
            s.name.toLowerCase().includes(detectedSub.toLowerCase()) ||
            detectedSub.toLowerCase().includes(s.name.toLowerCase())
        );
        if (matched) {
          setSubject(matched.name);
          setIsCustomSubject(false);
        }
      }
      setStatusMsg(
        `Extracted ${extractedTopicTitles.length} topics and ${data.curriculum.learningObjectives.length} learning objectives from your curriculum.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Curriculum extraction failed.');
    } finally {
      setExtractingCurriculum(false);
    }
  };

  const toggleCurriculumTopic = (title: string) => {
    setSelectedCurriculumTopics((prev) => {
      const next = prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title];
      if (next.length > 0) {
        setTopic(next.join(', '));
      }
      return next;
    });
  };

  const handleSelectStandardSubject = (subjectName: string) => {
    setIsCustomSubject(false);
    setSubject(subjectName);
  };

  const toggleType = (label: string) => {
    setSelectedTypes((prev) =>
      prev.includes(label)
        ? prev.length > 1
          ? prev.filter((x) => x !== label)
          : prev
        : [...prev, label]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setErrorMsg('Internet connection required to generate tests with AMA_G AI.');
      return;
    }
    const finalSubject = (isCustomSubject ? customSubjectInput : subject).trim();
    if (!finalSubject) {
      setErrorMsg('Please select or enter a subject.');
      return;
    }

    setGenerating(true);
    setErrorMsg('');
    setStatusMsg('');

    let curriculumContext = '';
    if (extractedCurriculum) {
      const activeTopics = extractedCurriculum.topics.filter(
        (t) => selectedCurriculumTopics.length === 0 || selectedCurriculumTopics.includes(t.title)
      );
      curriculumContext = [
        `Curriculum: ${extractedCurriculum.curriculumTitle}`,
        `Summary: ${extractedCurriculum.summary}`,
        `Selected Topics & Objectives:\n${activeTopics
          .map(
            (t) =>
              `- ${t.title} (Subtopics: ${t.subtopics.join(', ')}; Objectives: ${t.learningObjectives.join('; ')}; Assessment Focus: ${t.assessmentFocus})`
          )
          .join('\n')}`,
        `General Objectives: ${extractedCurriculum.learningObjectives.join('; ')}`,
        `Assessment Requirements: ${extractedCurriculum.assessmentRequirements.join('; ')}`,
      ].join('\n');
    }

    try {
      const token = await getIdToken();
      const res = await fetch('/api/ai/generate-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          schoolName: schoolName.trim(),
          subject: finalSubject,
          gradeLevel,
          topic: topic.trim(),
          topicsList: selectedCurriculumTopics,
          curriculumContext,
          questionCount,
          totalMarks: targetTotalMarks,
          durationMinutes,
          difficulty,
          questionTypes: selectedTypes,
          customInstructions: customInstructions.trim(),
          markingGuidelines: markingGuidelinesInput.trim(),
          focusMode: generatorFocus,
        }),
      });
      const rawGenText = await res.text();
      let data: {
        error?: string;
        title?: string;
        instructions?: string;
        markingGuidelinesSummary?: string;
        durationMinutes?: number;
        questions?: TestQuestion[];
      } = {};
      try {
        data = JSON.parse(rawGenText);
      } catch {
        throw new Error(`Server returned an unexpected response (${res.status}).`);
      }
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate test.');
      }

      const generatedTitle = data.title || `${finalSubject}: ${topic}`;
      setSubject(finalSubject);
      setTestTitle(
        generatorFocus === 'worksheet' && !generatedTitle.toLowerCase().includes('worksheet')
          ? `Worksheet · ${generatedTitle}`
          : generatedTitle
      );
      setInstructions(data.instructions || customInstructions);
      setMarkingGuidelines(data.markingGuidelinesSummary || markingGuidelinesInput);
      setDurationMinutes(data.durationMinutes || durationMinutes);
      setQuestions(Array.isArray(data.questions) ? data.questions : []);
      setOutputTab(generatorFocus === 'memorandum' ? 'memorandum' : 'preview');
      setStatusMsg(
        generatorFocus === 'worksheet'
          ? 'Classroom practice worksheet generated with answer key.'
          : generatorFocus === 'memorandum'
            ? 'Test paper and complete marking memorandum generated.'
            : 'Formal examination paper and marking memorandum generated.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate test.');
    } finally {
      setGenerating(false);
    }
  };

  // Inline Question Editor handlers
  const updateQuestionField = <K extends keyof TestQuestion>(
    index: number,
    field: K,
    value: TestQuestion[K]
  ) => {
    setQuestions((prev) =>
      prev.map((q, idx) => (idx === index ? {...q, [field]: value} : q))
    );
  };

  const handleAddQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      {
        number: prev.length + 1,
        type: 'short_answer',
        prompt: 'Write your new question prompt here...',
        correctAnswer: 'Expected model answer...',
        rubricNote: 'Award full marks for accurate explanation.',
        marks: 2,
      },
    ]);
  };

  const handleDeleteQuestion = (index: number) => {
    setQuestions((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((q, idx) => ({...q, number: idx + 1}))
    );
  };

  const handleSave = async () => {
    if (!activeClass) {
      setErrorMsg('Create or select a classroom in the Teacher Dashboard first.');
      return;
    }
    if (questions.length === 0) return;
    setSaving(true);
    setErrorMsg('');
    const finalSubject = (isCustomSubject ? customSubjectInput : subject).trim() || activeClass.subject;
    const finalTitle = testTitle.trim() || `${finalSubject} Assessment`;
    const sameClassAsInitial =
      initialAssessment?.type === 'generated_test' && initialAssessment.classId === activeClass.id;
    try {
      await onSaveAssessment({
        id: sameClassAsInitial ? initialAssessment.id : undefined,
        classId: activeClass.id,
        title: finalTitle,
        subject: finalSubject,
        gradeLevel,
        type: 'generated_test',
        status: 'published',
        maxScore: computedTotalMarks,
        instructions: instructions.slice(0, 1450),
        questions,
      });
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            getDraftMetaKey(finalTitle, finalSubject),
            JSON.stringify({schoolName, durationMinutes, markingGuidelines})
          );
        } catch {
          // Ignore storage error
        }
      }
      setStatusMsg(
        isOnline
          ? `Saved "${finalTitle}" to ${activeClass.name}.`
          : `Saved offline for ${activeClass.name}. Syncs automatically when reconnected.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save assessment right now. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = () => {
    if (outputTab === 'edit') {
      setOutputTab('preview');
      window.setTimeout(() => window.print(), 120);
    } else {
      window.print();
    }
  };

  const headingByFocus =
    generatorFocus === 'memorandum'
      ? 'Memorandum & Marking Key Generator'
      : generatorFocus === 'worksheet'
        ? 'AI Classroom Worksheet Generator'
        : 'AI Test, Exam & Curriculum Generator';

  return (
    <div className="space-y-6">
      {/* SECTION 1: TOP CONTROLS, CURRICULUM UPLOAD & CAMERA OCR, SUBJECTS, AND SETTINGS */}
      <section className="glass-obsidian glass-blue-glow rounded-3xl p-5 sm:p-7 space-y-6 no-print">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-bold text-white">{headingByFocus}</h1>
            <p className="text-sm text-zinc-400 max-w-2xl">
              Upload or photograph curriculum pages, pick your subject, customize exam settings, and preview, edit, download PDFs, or print formal papers and memorandums.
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
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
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
                  'Upload or photograph your curriculum pages to extract topics automatically, choose from 18 school subjects or enter a custom subject, configure marks and duration, then preview, edit, print, or export separate Student and Memorandum PDFs.',
                  'How to Use the Upgraded Test Generator',
                  true,
                  'test_guide'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Guide Me
            </button>
            {!isOnline && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-950/40 px-3.5 py-2 text-xs text-amber-200">
                <WifiOff className="w-4 h-4 shrink-0" />
                AI Generation offline · Edit, Print &amp; PDF exports work offline
              </div>
            )}
          </div>
        </div>

        {/* STEP A: CURRICULUM UPLOAD & CAMERA CAPTURE */}
        <div className="rounded-2xl border border-sky-400/25 bg-black/55 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4 text-sky-200" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-white">
                  1. Curriculum Document &amp; Camera Scanner (Optional)
                </h2>
                <p className="text-xs text-zinc-400">
                  Photograph curriculum pages or upload multiple images, PDFs, or Word (.docx) syllabi to anchor your test.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={curriculumImageInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleCurriculumFilesSelected}
                className="hidden"
              />
              <input
                ref={curriculumFileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,image/*"
                multiple
                onChange={handleCurriculumFilesSelected}
                className="hidden"
              />

              {!curriculumCameraOpen ? (
                <button
                  type="button"
                  onClick={() => void startCurriculumCamera()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/25 min-h-[38px] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Take Photo
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCurriculumCamera}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/40 bg-red-950/60 px-3 py-2 text-xs font-semibold text-red-100 min-h-[38px] cursor-pointer"
                >
                  <StopCircle className="w-3.5 h-3.5" />
                  Close Camera
                </button>
              )}

              <button
                type="button"
                onClick={() => curriculumImageInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[38px] cursor-pointer whitespace-nowrap shrink-0"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                Upload Images
              </button>

              <button
                type="button"
                onClick={() => curriculumFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[38px] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload PDF / Docs
              </button>
            </div>
          </div>

          {curriculumCameraOpen && (
            <div className="rounded-2xl border border-sky-400/40 bg-black p-3 space-y-3">
              <video
                ref={curriculumVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full max-h-72 object-contain rounded-xl bg-zinc-950"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-zinc-400">
                  Hold syllabus or textbook page steady and capture up to 6 pages.
                </span>
                <button
                  type="button"
                  onClick={captureCurriculumPage}
                  className="silver-cta inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold min-h-[40px] cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Snap Curriculum Page ({curriculumFiles.length}/6)
                </button>
              </div>
            </div>
          )}

          {curriculumFiles.length > 0 && (
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap gap-2.5">
                {curriculumFiles.map((cf) => (
                  <div
                    key={cf.id}
                    className="group relative flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/90 px-3 py-2 text-xs text-zinc-200"
                  >
                    {cf.kind === 'image' ? (
                      <img
                        src={cf.dataUrl}
                        alt={cf.fileName}
                        className="w-8 h-8 rounded object-cover border border-zinc-700 shrink-0"
                      />
                    ) : (
                      <FileUp className="w-4 h-4 text-sky-300 shrink-0" />
                    )}
                    <span className="max-w-[160px] truncate font-medium">{cf.fileName}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${cf.fileName}`}
                      onClick={() =>
                        setCurriculumFiles((prev) => prev.filter((item) => item.id !== cf.id))
                      }
                      className="text-zinc-400 hover:text-red-300 p-0.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!isOnline || extractingCurriculum}
                  onClick={() => void handleExtractCurriculum()}
                  className="silver-cta inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold min-h-[40px] cursor-pointer disabled:opacity-50"
                >
                  {extractingCurriculum ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {extractingCurriculum
                    ? 'Extracting Curriculum Topics & Objectives...'
                    : `Extract Topics & Objectives (${curriculumFiles.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCurriculumFiles([]);
                    setExtractedCurriculum(null);
                    setSelectedCurriculumTopics([]);
                  }}
                  className="text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  Clear Files
                </button>
              </div>
            </div>
          )}

          {extractedCurriculum && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/15 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-emerald-300">
                    Curriculum Extracted: {extractedCurriculum.curriculumTitle}
                  </p>
                  <p className="text-xs text-zinc-300 mt-0.5">{extractedCurriculum.summary}</p>
                </div>
                <span className="text-[11px] font-medium text-emerald-200">
                  {selectedCurriculumTopics.length} topics selected
                </span>
              </div>

              {extractedCurriculum.topics.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-zinc-400">
                    Click topics to include in your test:
                  </p>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {extractedCurriculum.topics.map((t) => {
                      const active = selectedCurriculumTopics.includes(t.title);
                      return (
                        <button
                          key={t.title}
                          type="button"
                          onClick={() => toggleCurriculumTopic(t.title)}
                          className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                            active
                              ? 'border-emerald-400/60 bg-emerald-500/15 text-white'
                              : 'border-zinc-800 bg-black/50 text-zinc-300 hover:border-zinc-600'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold leading-snug">{t.title}</span>
                            {active && <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />}
                          </div>
                          {t.subtopics.length > 0 && (
                            <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2">
                              {t.subtopics.join(' · ')}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {extractedCurriculum.assessmentRequirements.length > 0 && (
                <div className="text-[11px] text-zinc-300 border-t border-emerald-500/20 pt-2">
                  <span className="font-semibold text-emerald-200">Assessment Requirements: </span>
                  {extractedCurriculum.assessmentRequirements.slice(0, 4).join(' • ')}
                </div>
              )}
            </div>
          )}
        </div>

        {/* STEP B: PROFESSIONAL SUBJECT SELECTION MENU (18 SUBJECTS + CUSTOM) */}
        <div className="rounded-2xl border border-zinc-800 bg-black/45 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">
                2. Select Subject
              </h2>
              <p className="text-xs text-zinc-400">
                Choose from all 18 curriculum subjects via cards or dropdown, or add a custom subject.
              </p>
            </div>

            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
              <button
                type="button"
                onClick={() => setSubjectViewMode('cards')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                  subjectViewMode === 'cards'
                    ? 'bg-zinc-100 text-zinc-950 font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setSubjectViewMode('dropdown')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                  subjectViewMode === 'dropdown'
                    ? 'bg-zinc-100 text-zinc-950 font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <ListFilter className="w-3.5 h-3.5" />
                Dropdown
              </button>
            </div>
          </div>

          {subjectViewMode === 'dropdown' ? (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Curriculum Subject</label>
                <select
                  value={isCustomSubject ? '__custom__' : subject}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setIsCustomSubject(true);
                    } else {
                      handleSelectStandardSubject(e.target.value);
                    }
                  }}
                  className="w-full rounded-xl bg-black/70 border border-zinc-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-sky-400/60"
                >
                  {STANDARD_SUBJECTS.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                  <option value="__custom__">+ Custom Subject...</option>
                </select>
              </div>
              {isCustomSubject && (
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Custom Subject Name</label>
                  <input
                    type="text"
                    value={customSubjectInput}
                    onChange={(e) => {
                      setCustomSubjectInput(e.target.value);
                      setSubject(e.target.value);
                    }}
                    placeholder="Enter custom subject..."
                    className="w-full rounded-xl bg-black/70 border border-sky-400/50 px-3 py-2.5 text-sm text-white focus:outline-none"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {STANDARD_SUBJECTS.map((s) => {
                  const selected = !isCustomSubject && subject === s.name;
                  return (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => handleSelectStandardSubject(s.name)}
                      className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer flex flex-col justify-between min-h-[58px] ${
                        selected
                          ? 'border-sky-400/70 bg-sky-500/15 text-white shadow-[0_0_20px_-8px_rgba(56,189,248,0.45)]'
                          : 'border-zinc-800 bg-zinc-950/75 text-zinc-300 hover:border-zinc-600 hover:text-white'
                      }`}
                    >
                      <span className="text-xs font-semibold leading-snug">{s.name}</span>
                      <span className="text-[10px] text-zinc-500 mt-1">{s.shortTag}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setIsCustomSubject(true);
                    if (customSubjectInput.trim()) setSubject(customSubjectInput.trim());
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer flex flex-col justify-between min-h-[58px] ${
                    isCustomSubject
                      ? 'border-sky-400/70 bg-sky-500/15 text-white'
                      : 'border-dashed border-zinc-700 bg-black/50 text-zinc-300 hover:border-sky-400/50'
                  }`}
                >
                  <span className="text-xs font-semibold">+ Custom Subject</span>
                  <span className="text-[10px] text-zinc-500 mt-1">Other</span>
                </button>
              </div>

              {isCustomSubject && (
                <div className="max-w-md">
                  <label className="block text-xs text-zinc-400 mb-1">Enter Custom Subject</label>
                  <input
                    type="text"
                    value={customSubjectInput}
                    onChange={(e) => {
                      setCustomSubjectInput(e.target.value);
                      setSubject(e.target.value);
                    }}
                    placeholder="e.g. Design & Technology, Oshiwambo, French..."
                    className="w-full rounded-xl bg-black/70 border border-sky-400/50 px-3 py-2.5 text-sm text-white focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* STEP C: TEST GENERATION SETTINGS FORM */}
        <form
          data-tour="test-builder-form"
          onSubmit={handleGenerate}
          className="grid sm:grid-cols-12 gap-4 border-t border-zinc-800/80 pt-5"
        >
          <div className="sm:col-span-4">
            <label className="block text-xs text-zinc-400 mb-1">School / Institution Name</label>
            <input
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="e.g. Kuisebmond Secondary School"
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs text-zinc-400 mb-1">Grade / School Level</label>
            <input
              type="text"
              list="amag-grade-presets"
              required
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-400"
            />
            <datalist id="amag-grade-presets">
              {GRADE_PRESETS.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </div>

          <div className="sm:col-span-5">
            <label className="block text-xs text-zinc-400 mb-1">
              Topics / Curriculum Units
            </label>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Enter topic(s) or pick extracted curriculum topics above"
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs text-zinc-400 mb-1">Test Difficulty</label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-zinc-400"
            >
              <option value="Foundational">Foundational</option>
              <option value="Balanced">Balanced</option>
              <option value="Standard Exam">Standard Exam</option>
              <option value="Exam Rigor">High Exam Rigor</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs text-zinc-400 mb-1">Target Total Marks</label>
            <input
              type="number"
              min={5}
              max={500}
              value={targetTotalMarks}
              onChange={(e) => setTargetTotalMarks(Math.max(5, Number(e.target.value) || 40))}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm font-mono-tabular text-white focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs text-zinc-400 mb-1">Number of Questions</label>
            <input
              type="number"
              min={1}
              max={40}
              value={questionCount}
              onChange={(e) => setQuestionCount(Math.max(1, Math.min(40, Number(e.target.value) || 8)))}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm font-mono-tabular text-white focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs text-zinc-400 mb-1">Exam Duration (Minutes)</label>
            <input
              type="number"
              min={10}
              max={300}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Math.max(10, Number(e.target.value) || 45))}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-sm font-mono-tabular text-white focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div className="sm:col-span-12">
            <label className="block text-xs text-zinc-400 mb-1.5">Question Types</label>
            <div className="flex flex-wrap gap-2">
              {QUESTION_TYPE_OPTIONS.map((fmt) => {
                const active = selectedTypes.includes(fmt.label);
                return (
                  <button
                    type="button"
                    key={fmt.label}
                    onClick={() => toggleType(fmt.label)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-medium border transition min-h-[38px] cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-zinc-100 text-zinc-950 border-white font-semibold'
                        : 'bg-zinc-900/80 text-zinc-300 border-zinc-700 hover:bg-zinc-800'
                    }`}
                  >
                    {fmt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-6">
            <label className="block text-xs text-zinc-400 mb-1">Examination Instructions</label>
            <textarea
              rows={3}
              value={customInstructions}
              onChange={(e) => setCustomInstructions(e.target.value)}
              className="w-full min-h-[76px] resize-y rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div className="sm:col-span-6">
            <label className="block text-xs text-zinc-400 mb-1">Marking Guidelines</label>
            <textarea
              rows={3}
              value={markingGuidelinesInput}
              onChange={(e) => setMarkingGuidelinesInput(e.target.value)}
              className="w-full min-h-[76px] resize-y rounded-xl bg-black/60 border border-zinc-700 px-3 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div className="sm:col-span-12 flex flex-wrap items-center justify-end gap-3 pt-1">
            <button
              type="submit"
              disabled={!isOnline || generating}
              className="silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold min-h-[46px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Sparkles className="w-4 h-4 shrink-0" />
              )}
              {!isOnline
                ? 'Requires Internet for AI Generation'
                : generating
                  ? 'Generating Examination & Memorandum...'
                  : extractedCurriculum
                    ? 'Generate Curriculum-Aligned Test & Memo'
                    : 'Generate Test & Memorandum'}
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

      {/* SECTION 2: GENERATED TEST OUTPUT (PREVIEW, SEPARATE MEMORANDUM, EDIT, PDF & PRINT) */}
      {questions.length > 0 && (
        <section className="glass-obsidian rounded-3xl p-5 sm:p-7 space-y-5">
          {/* Output Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4 no-print">
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-black/70 border border-zinc-800">
              <button
                type="button"
                onClick={() => setOutputTab('preview')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                  outputTab === 'preview'
                    ? 'bg-zinc-100 text-zinc-950 font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Exam Paper Preview
              </button>
              <button
                type="button"
                onClick={() => setOutputTab('memorandum')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                  outputTab === 'memorandum'
                    ? 'bg-zinc-100 text-zinc-950 font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                Memorandum &amp; Marking Guide
              </button>
              <button
                type="button"
                onClick={() => setOutputTab('edit')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                  outputTab === 'edit'
                    ? 'bg-zinc-100 text-zinc-950 font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Questions ({questions.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  exportTestToPdf({
                    title: testTitle,
                    schoolName,
                    subject,
                    gradeLevel,
                    instructions,
                    markingGuidelines,
                    durationMinutes,
                    totalMarks: computedTotalMarks,
                    questions,
                    includeAnswerKey: false,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
                Student PDF
              </button>

              <button
                type="button"
                onClick={() =>
                  exportTestToPdf({
                    title: testTitle,
                    schoolName,
                    subject,
                    gradeLevel,
                    instructions,
                    markingGuidelines,
                    durationMinutes,
                    totalMarks: computedTotalMarks,
                    questions,
                    includeAnswerKey: true,
                    memorandumOnly: true,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
                Memorandum PDF
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/25 min-h-[40px] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="silver-cta inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold min-h-[40px] cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Test'}
              </button>
            </div>
          </div>

          {/* VIEW 1 & 2: PRINTABLE FORMAL EXAM SHEET OR SEPARATE MEMORANDUM */}
          {(outputTab === 'preview' || outputTab === 'memorandum') && (
            <article
              id="amag-printable-exam"
              className="rounded-2xl bg-white text-zinc-950 p-6 sm:p-10 shadow-2xl space-y-6"
            >
              {/* Formal Exam Header */}
              <header className="border-b-2 border-zinc-900 pb-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    {schoolName.trim() && (
                      <p className="text-xs font-bold uppercase tracking-widest text-zinc-600">
                        {schoolName.trim()}
                      </p>
                    )}
                    <h2 className="text-xl sm:text-2xl font-extrabold text-zinc-950 mt-0.5">
                      {outputTab === 'memorandum'
                        ? `${testTitle || `${subject} Examination`} — MARKING MEMORANDUM`
                        : testTitle || `${subject} Examination`}
                    </h2>
                  </div>
                  <div className="border border-zinc-900 px-3.5 py-2 text-right shrink-0">
                    <p className="text-[11px] uppercase tracking-wider font-bold text-zinc-600">
                      Total Marks
                    </p>
                    <p className="text-lg font-extrabold font-mono-tabular text-zinc-950">
                      {computedTotalMarks}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-medium text-zinc-800 bg-zinc-100 border border-zinc-300 rounded-lg px-3 py-2">
                  <span>
                    <strong>Subject:</strong> {subject}
                  </span>
                  <span>
                    <strong>Grade:</strong> {gradeLevel}
                  </span>
                  <span>
                    <strong>Duration:</strong> {durationMinutes} min
                  </span>
                  <span>
                    <strong>Questions:</strong> {questions.length}
                  </span>
                </div>

                {outputTab === 'preview' ? (
                  <div className="grid sm:grid-cols-12 gap-3 pt-1 text-xs font-semibold text-zinc-800">
                    <div className="sm:col-span-6 border-b border-zinc-500 pb-1">
                      Learner Name: ______________________________________
                    </div>
                    <div className="sm:col-span-3 border-b border-zinc-500 pb-1">
                      Date: _______________
                    </div>
                    <div className="sm:col-span-3 border-b border-zinc-500 pb-1 text-right font-mono-tabular">
                      Score: _____ / {computedTotalMarks}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-300 px-3 py-2 text-xs text-emerald-950 font-semibold">
                    OFFICIAL TEACHER MARKING MEMORANDUM &amp; ASSESSMENT GUIDELINES
                  </div>
                )}
              </header>

              {/* Instructions or Marking Guidelines */}
              <div className="rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-3 text-xs text-zinc-800 space-y-1">
                <p className="font-bold uppercase tracking-wider text-zinc-900">
                  {outputTab === 'memorandum'
                    ? 'General Marking Guidelines'
                    : 'Instructions to Learners'}
                </p>
                <p className="leading-relaxed">
                  {outputTab === 'memorandum' ? markingGuidelines : instructions}
                </p>
              </div>

              {/* Questions or Memorandum Answers */}
              <div className="space-y-5 divide-y divide-zinc-200">
                {questions.map((q) => (
                  <div key={q.number} className="pt-4 first:pt-0 space-y-2.5 print-avoid-break">
                    <div className="flex items-start justify-between gap-4">
                      <p className="text-sm font-bold text-zinc-950 leading-relaxed">
                        <span className="font-mono-tabular mr-2">{q.number}.</span>
                        {q.prompt}
                      </p>
                      <span className="text-xs font-bold font-mono-tabular text-zinc-800 whitespace-nowrap shrink-0">
                        [{q.marks} {q.marks === 1 ? 'mk' : 'mks'}]
                      </span>
                    </div>

                    {outputTab === 'preview' && q.options && q.options.length > 0 && (
                      <ul className="grid sm:grid-cols-2 gap-1.5 pl-6 text-xs text-zinc-800">
                        {q.options.map((opt, idx) => (
                          <li key={idx}>
                            <span className="font-mono-tabular font-semibold mr-1.5">
                              {String.fromCharCode(65 + idx)})
                            </span>
                            {opt}
                          </li>
                        ))}
                      </ul>
                    )}

                    {outputTab === 'preview' && (!q.options || q.options.length === 0) && (
                      <div className="pl-6 pt-1 space-y-3">
                        {Array.from({
                          length: q.type === 'essay' ? 4 : q.type === 'problem_solving' ? 3 : 2,
                        }).map((_, lineIdx) => (
                          <div key={lineIdx} className="border-b border-zinc-300 h-5" />
                        ))}
                      </div>
                    )}

                    {outputTab === 'memorandum' && (
                      <div className="ml-6 rounded-xl border border-emerald-300 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-zinc-900 space-y-1">
                        <p>
                          <strong className="text-emerald-900">Expected Answer:</strong>{' '}
                          {q.correctAnswer}
                        </p>
                        {q.rubricNote && (
                          <p className="text-zinc-700">
                            <strong>Marking Rubric:</strong> {q.rubricNote}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <footer className="border-t-2 border-zinc-900 pt-3 flex items-center justify-between text-xs font-bold text-zinc-800">
                <span>Generated with AMA_G AI Assessment Studio</span>
                <span className="font-mono-tabular">GRAND TOTAL: {computedTotalMarks} MARKS</span>
              </footer>
            </article>
          )}

          {/* VIEW 3: INLINE TEST & QUESTION EDITOR */}
          {outputTab === 'edit' && (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-12 gap-4 rounded-2xl border border-zinc-800 bg-black/55 p-4">
                <div className="sm:col-span-5">
                  <label className="block text-xs text-zinc-400 mb-1">Examination Title</label>
                  <input
                    type="text"
                    value={testTitle}
                    onChange={(e) => setTestTitle(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-xs text-zinc-400 mb-1">School Name</label>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs text-zinc-400 mb-1">Duration (min)</label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Math.max(5, Number(e.target.value) || 45))}
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2 text-sm font-mono-tabular text-white"
                  />
                </div>
                <div className="sm:col-span-6">
                  <label className="block text-xs text-zinc-400 mb-1">Instructions</label>
                  <textarea
                    rows={2}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="sm:col-span-6">
                  <label className="block text-xs text-zinc-400 mb-1">Marking Guidelines</label>
                  <textarea
                    rows={2}
                    value={markingGuidelines}
                    onChange={(e) => setMarkingGuidelines(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="space-y-3">
                {questions.map((q, idx) => (
                  <div
                    key={`${q.number}-${idx}`}
                    className="rounded-2xl border border-zinc-800 bg-black/50 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-sky-300 font-mono-tabular">
                        Question {q.number}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="text-xs text-zinc-400">Marks:</label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={q.marks}
                          onChange={(e) =>
                            updateQuestionField(idx, 'marks', Math.max(1, Number(e.target.value) || 1))
                          }
                          className="w-16 rounded-lg bg-zinc-950 border border-zinc-700 px-2 py-1 text-xs font-mono-tabular text-white text-center"
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(idx)}
                          title="Remove question"
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={q.prompt}
                      onChange={(e) => updateQuestionField(idx, 'prompt', e.target.value)}
                      className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2 text-sm text-white"
                    />

                    {q.options && q.options.length > 0 && (
                      <div className="grid sm:grid-cols-2 gap-2">
                        {q.options.map((opt, optIdx) => (
                          <input
                            key={optIdx}
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const nextOpts = [...(q.options || [])];
                              nextOpts[optIdx] = e.target.value;
                              updateQuestionField(idx, 'options', nextOpts);
                            }}
                            placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                            className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-1.5 text-xs text-zinc-200"
                          />
                        ))}
                      </div>
                    )}

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-emerald-300 mb-1">
                          Memorandum Answer
                        </label>
                        <input
                          type="text"
                          value={q.correctAnswer}
                          onChange={(e) => updateQuestionField(idx, 'correctAnswer', e.target.value)}
                          className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">
                          Marking Rubric Note
                        </label>
                        <input
                          type="text"
                          value={q.rubricNote || ''}
                          onChange={(e) => updateQuestionField(idx, 'rubricNote', e.target.value)}
                          className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleAddQuestion}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 min-h-[40px] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Custom Question
                </button>
                <span className="text-xs font-semibold text-zinc-300 font-mono-tabular">
                  Computed Total: {computedTotalMarks} Marks
                </span>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
