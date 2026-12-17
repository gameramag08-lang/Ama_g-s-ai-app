export type AppTab =
  | 'launcher'
  | 'companion'
  | 'dashboard'
  | 'scanner'
  | 'excel'
  | 'tests'
  | 'assistant'
  | 'roadmap'
  | 'about'
  | 'settings';

export interface TeacherProfile {
  uid: string;
  displayName: string;
  email: string;
  schoolName?: string;
  subjectArea?: string;
  role: 'teacher';
  onboardingSurveyStatus?: 'submitted' | 'skipped';
  referralSource?: string;
  referralOther?: string;
  initialFeedback?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FounderBiography {
  founderName: string;
  school: string;
  qualifications: string;
  achievements: string;
  personalNote: string;
}

export interface LessonPlanSection {
  id: string;
  kind: 'header_banner' | 'metadata_grid' | 'table' | 'text_section' | 'checklist' | 'signature_row';
  heading: string;
  columns: number;
  columnWidths?: number[];
  tableHeaders?: string[];
  tableRows?: string[][];
  bodyText?: string;
}

export interface LessonPlanLayoutDocument {
  documentTitle: string;
  schoolHeader: string;
  hasSchoolLogo: boolean;
  logoCaption?: string;
  customLogoDataUrl?: string;
  pageOrientation: 'portrait' | 'landscape';
  fontStyle: 'sans' | 'serif' | 'mono';
  borderStyle: 'grid' | 'boxed' | 'minimal';
  spacingStyle: 'compact' | 'standard' | 'relaxed';
  detectedNotes?: string;
  sections: LessonPlanSection[];
}

export interface Classroom {
  id: string;
  ownerId: string;
  name: string;
  subject: string;
  gradeLevel: string;
  academicTerm?: string;
  learnerCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Learner {
  id: string;
  ownerId: string;
  classId: string;
  studentCode: string;
  fullName: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MarkEntry {
  studentCode: string;
  studentName: string;
  score: number;
  maxScore: number;
  confidence?: 'high' | 'medium' | 'low';
  notes?: string;
}

export type TestQuestionType =
  | 'multiple_choice'
  | 'short_answer'
  | 'problem_solving'
  | 'essay'
  | 'true_false';

export interface TestQuestion {
  number: number;
  type: TestQuestionType;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  rubricNote?: string;
  marks: number;
}

export interface CurriculumTopicItem {
  title: string;
  subtopics: string[];
  learningObjectives: string[];
  assessmentFocus: string;
}

export interface ExtractedCurriculum {
  curriculumTitle: string;
  detectedSubject: string;
  detectedGradeLevel: string;
  summary: string;
  topics: CurriculumTopicItem[];
  learningObjectives: string[];
  assessmentRequirements: string[];
}

export interface Assessment {
  id: string;
  ownerId: string;
  classId: string;
  title: string;
  subject: string;
  gradeLevel?: string;
  type: 'marks_sheet' | 'generated_test' | 'excel_workbook';
  status: 'draft' | 'published' | 'archived';
  maxScore: number;
  entries?: MarkEntry[];
  questions?: TestQuestion[];
  instructions?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AINote {
  id: string;
  ownerId: string;
  title: string;
  category: 'lesson' | 'rubric' | 'feedback' | 'analyze';
  content: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type OfflineMutationType =
  | 'create_class'
  | 'create_learner'
  | 'save_assessment'
  | 'save_ai_note'
  | 'delete_assessment'
  | 'delete_ai_note';

export interface OfflineQueueItem {
  id: string;
  type: OfflineMutationType;
  docId: string;
  payload: Record<string, unknown>;
  createdAtIso: string;
}

export type TestFocusMode = 'test' | 'memorandum' | 'worksheet';
export type AssistantFocusMode = {
  category: AINote['category'];
  lessonSubTab?: 'scanner' | 'writer';
  promptHint?: string;
};

export interface CompanionNavAction {
  tab: Exclude<AppTab, 'launcher' | 'companion'>;
  label: string;
  reason: string;
  testFocus?: TestFocusMode;
  assistantFocus?: AssistantFocusMode;
  tourId?: string;
}

export interface CompanionMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAtIso: string;
  source?: 'chat' | 'voice' | 'live' | 'coach';
  navigationAction?: CompanionNavAction;
}

export interface TourStep {
  id: string;
  tab: AppTab;
  targetSelector?: string;
  title: string;
  instruction: string;
  testFocus?: TestFocusMode;
  assistantFocus?: AssistantFocusMode;
}

export interface PlannedPricingTier {
  id: string;
  name: string;
  priceLabel: string;
  billingNote: string;
  summary: string;
}

export interface PlannedPricingConfig {
  earlyAccessVersion: string;
  noticeHeadline: string;
  noticeBody: string;
  tiers: PlannedPricingTier[];
}


