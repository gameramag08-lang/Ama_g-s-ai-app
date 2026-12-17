import type {TourStep} from '../types/ama';

export interface TourDefinition {
  id: 'full-app' | 'test-tour' | 'scanner-tour' | 'excel-tour' | 'lesson-tour' | 'dashboard-tour';
  name: string;
  steps: TourStep[];
}

export const APP_TOURS: Record<TourDefinition['id'], TourDefinition> = {
  'full-app': {
    id: 'full-app',
    name: 'Full AMA_G AI Guided Walkthrough',
    steps: [
      {
        id: 'tour-hub',
        tab: 'launcher',
        targetSelector: '[data-tour="hub-quick-actions"]',
        title: '1. Workspace Hub Quick Actions',
        instruction:
          'Your Workspace Hub puts all everyday teaching tools—Marks Scanner, Test Generator, Lesson Plan Creator, Memorandums, Worksheets, and Smart Mark Calculator—in one interactive place.',
      },
      {
        id: 'tour-scanner',
        tab: 'scanner',
        targetSelector: '[data-tour="scanner-capture"]',
        title: '2. Smart Optical Marks Scanner',
        instruction:
          'Photograph a printed or handwritten paper mark sheet (or upload an image) here. AI extracts each learner score for you to review before sending to Excel or saving.',
      },
      {
        id: 'tour-tests',
        tab: 'tests',
        testFocus: 'test',
        targetSelector: '[data-tour="test-builder-form"]',
        title: '3. AI Test, Memorandum & Worksheet Generator',
        instruction:
          'Choose Test & Exam, Memorandum & Key, or Worksheet mode, set subject, grade level, topic, difficulty, and question mix, then generate clean Student and Teacher Answer Key PDFs.',
      },
      {
        id: 'tour-lessons',
        tab: 'assistant',
        assistantFocus: {category: 'lesson', lessonSubTab: 'scanner'},
        targetSelector: '[data-tour="lesson-scanner-panel"]',
        title: '4. Layout-Preserving Lesson Plan Scanner',
        instruction:
          'Upload or photograph your school’s existing lesson plan template. AMA_G AI preserves tables, columns, and headings while helping you update or generate lessons.',
      },
      {
        id: 'tour-excel',
        tab: 'excel',
        targetSelector: '[data-tour="excel-workspace"]',
        title: '5. Smart Mark Calculator & Offline Gradebooks',
        instruction:
          'Enter or paste learner marks to compute automatic percentages, pass rates, and averages, and export formatted Excel (.xlsx) or PDF reports even without internet.',
      },
      {
        id: 'tour-dashboard',
        tab: 'dashboard',
        targetSelector: '[data-tour="dashboard-classes"]',
        title: '6. Classrooms & Learner Rosters',
        instruction:
          'Organize your classes, add learners cleanly, and return anytime to any saved mark sheet, test, or AI note stored safely in your account.',
      },
    ],
  },
  'test-tour': {
    id: 'test-tour',
    name: 'How to Create a Test & Memorandum',
    steps: [
      {
        id: 't1',
        tab: 'tests',
        testFocus: 'test',
        targetSelector: '[data-tour="test-mode-switch"]',
        title: 'Choose Document Style',
        instruction:
          'Switch between Test & Exam, Memorandum & Key, or Worksheet depending on what your learners need today.',
      },
      {
        id: 't2',
        tab: 'tests',
        testFocus: 'test',
        targetSelector: '[data-tour="test-builder-form"]',
        title: 'Enter Grade, Subject & Topic',
        instruction:
          'Fill in your Subject, Grade Level (such as Grade 5), Topic, Difficulty, and Question formats, then click Generate.',
      },
    ],
  },
  'scanner-tour': {
    id: 'scanner-tour',
    name: 'How to Scan Paper Marks',
    steps: [
      {
        id: 's1',
        tab: 'scanner',
        targetSelector: '[data-tour="scanner-capture"]',
        title: 'Capture or Upload Your Mark Sheet',
        instruction:
          'Tap Live Camera or Upload Photo to load an image of your mark sheet, then click Scan and Extract Marks with AI.',
      },
    ],
  },
  'excel-tour': {
    id: 'excel-tour',
    name: 'How to Calculate Marks & Export Excel',
    steps: [
      {
        id: 'e1',
        tab: 'excel',
        targetSelector: '[data-tour="excel-workspace"]',
        title: 'Smart Mark Calculator Table',
        instruction:
          'Load your classroom roster or add learner rows directly. Scores calculate percentages and pass rates automatically for Excel (.xlsx) or PDF export.',
      },
    ],
  },
  'lesson-tour': {
    id: 'lesson-tour',
    name: 'How to Prepare & Scan Lesson Plans',
    steps: [
      {
        id: 'l1',
        tab: 'assistant',
        assistantFocus: {category: 'lesson', lessonSubTab: 'scanner'},
        targetSelector: '[data-tour="lesson-scanner-panel"]',
        title: 'Scan or Draft a Lesson Plan',
        instruction:
          'Photograph or upload an existing lesson plan to keep your exact layout, or switch to AI Tools Writer to compose a lesson plan from scratch.',
      },
    ],
  },
  'dashboard-tour': {
    id: 'dashboard-tour',
    name: 'Organize Classrooms & Documents',
    steps: [
      {
        id: 'd1',
        tab: 'dashboard',
        targetSelector: '[data-tour="dashboard-classes"]',
        title: 'Manage Classes & Learners',
        instruction:
          'Create classrooms, register learner student codes, and view saved marks sheets, tests, and notes by class.',
      },
    ],
  },
};

export function getTourById(id?: string): TourDefinition {
  if (id && id in APP_TOURS) {
    return APP_TOURS[id as TourDefinition['id']];
  }
  return APP_TOURS['full-app'];
}
