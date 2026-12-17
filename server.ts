import 'dotenv/config';
import express, {type NextFunction, type Request, type Response} from 'express';
import fs from 'fs';
import {createServer} from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';
import {getApp, getApps, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import mammoth from 'mammoth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load Firebase projectId for ID token verification (requires zero IAM roles)
let firebaseProjectId = '';
try {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const rawConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {projectId?: string};
    if (rawConfig.projectId && rawConfig.projectId !== 'remixed-project-id') {
      firebaseProjectId = rawConfig.projectId;
    }
  }
} catch (err) {
  console.warn('Could not read firebase-applet-config.json:', err);
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({projectId: firebaseProjectId})
  : null;

let cachedAiKey = '';
let cachedAiClient: GoogleGenAI | null = null;
let cachedAudioAiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedAiClient || cachedAiKey !== apiKey) {
    cachedAiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
    });
    cachedAudioAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
    });
  }
  return cachedAiClient;
}

function getAudioGeminiClient(): GoogleGenAI | null {
  getGeminiClient();
  return cachedAudioAiClient;
}

const ALLOWED_TTS_VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as const;
type TtsVoice = (typeof ALLOWED_TTS_VOICES)[number];

const PRESET_NARRATOR_SCRIPTS: Record<string, string> = {
  welcome:
    'Welcome to AMA_G AI, your intelligent teaching assistant. AMA_G AI helps teachers scan and capture learner marks, create tests and examinations, generate memorandums and marking guidelines, prepare lesson plans while preserving their layout, save time on administrative work, and organize educational documents across all devices. Press Start My Journey or Explore AMA_G AI whenever you are ready.',
  launcher:
    'Welcome to the AMA_G AI Workspace Hub. Scroll sideways across the workflow cards or scroll down to choose what you would like to do: scan paper marks, build an Excel gradebook, generate a test paper, scan a lesson plan layout, or explore Upcoming Features.',
  dashboard:
    'This is your Teacher Dashboard. Create or select a classroom, add learner names and student codes, and reopen any saved mark sheet, Excel workbook, or generated test.',
  scanner:
    'In the Optical Marks Scanner, click Live Camera to photograph a paper mark sheet, or choose Upload to select a photo. Then press Scan and Extract Marks with AI to verify scores and send them straight to Excel.',
  excel:
    'In the Dynamic Excel Generator, review or type learner scores in the live spreadsheet table. Percentages, grades, and class averages calculate automatically, and you can export multi-sheet Excel files or PDF reports offline.',
  tests:
    'In the Test and Rubric Generator, enter your subject, grade level, topic, and question counts. AMA_G AI creates a balanced exam with an answer key and lets you download separate Student and Teacher Key PDFs.',
  assistant:
    'Inside AMA_G AI Teaching Tools, you can switch to the Smart Lesson Plan Photo Scanner to photograph or upload an existing printed, handwritten, PDF, or Word lesson plan. AMA_G AI preserves the exact tables, headings, and layout while letting you edit or generate a new lesson in the same format.',
  about:
    'Meet Lucas Amagola, the young student from Walvis Bay, Namibia, associated with K.S.S., who created AMA_G AI to make teaching easier and reduce administrative workload.',
  settings:
    'In Settings, you can replay the first-time welcome introduction, customize the AI Narrator voice, speed, and volume, or update the creator profile.',
  companion:
    'Welcome to AMA_G AI Assistant, your personal intelligent teaching companion. Use AI Chat, Voice to Chat, or Live Back-and-Forth Talking to plan lessons, create tests, calculate marks, or launch the guided app tour.',
  roadmap:
    'Welcome to AMA_G AI Upcoming Features. Watch the narrated MP4 explainer video, explore planned classroom tools, and submit teacher suggestions on what changes you need most.',
  survey:
    'Quick registration check-in: Tell us where you heard about AMA_G AI, and optionally share what you think about the app. You can also skip this step anytime.',
  lesson_upload_guide:
    'To use the Smart Lesson Plan Photo Scanner, click Live Camera to photograph a printed or handwritten lesson plan, or upload a photo, PDF, or Word document. AMA_G AI extracts your exact tables, columns, headings, and orientation so you can edit or generate a new lesson keeping the exact same layout.',
  marks_guide:
    'To use the Marks Scanner, click Live Camera to photograph a paper mark sheet or click Upload to choose an existing photo. Then click Scan and Extract Marks with AI. You can verify every learner score and send the marks straight into the Excel Generator.',
  test_guide:
    'To generate a test and memorandum, enter your subject, grade level, topic, difficulty, and question count, then select Generate Test and Key. Once created, you can toggle the Answer Key view and export separate Student Question Papers and Teacher Answer Keys as PDFs.',
  voice_check:
    'Hello! This is the AMA_G AI Narrator. I can read instructions, explain how the Marks Scanner, Test Generator, and Smart Lesson Plan Photo Scanner work, and display captions for every step.',
  creator_story:
    'Meet Lucas Amagola, the young creator behind AMA_G AI. Lucas Amagola is a young student from Walvis Bay, Namibia, associated with K.S.S. He has a passion for technology, artificial intelligence, creativity and finding innovative ways to solve everyday problems. AMA_G AI was created with a vision to make teaching easier, reduce the administrative workload faced by educators and give teachers more time to focus on their learners. Through this project, Lucas hopes to demonstrate how young innovators can use technology to make a meaningful difference in education. His vision is to continue improving AMA_G AI and make intelligent educational technology more accessible to teachers.',
};

const ttsAudioCache = new Map<string, string>();
function cacheTtsAudio(key: string, base64Wav: string) {
  if (ttsAudioCache.size >= 64) {
    const oldest = ttsAudioCache.keys().next().value;
    if (oldest) ttsAudioCache.delete(oldest);
  }
  ttsAudioCache.set(key, base64Wav);
}

interface AuthedRequest extends Request {
  teacherUid?: string;
  teacherEmail?: string;
}

async function requireTeacherAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!adminApp) {
    res.status(503).json({error: 'Authentication service is not configured.'});
    return;
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({error: 'Sign in required to use AMA_G AI tools.'});
    return;
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    res.status(401).json({error: 'Missing authentication token.'});
    return;
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    if (!decoded.email_verified) {
      res.status(403).json({error: 'A verified Google account is required.'});
      return;
    }
    req.teacherUid = decoded.uid;
    req.teacherEmail = decoded.email;
    next();
  } catch (err) {
    console.error('Token verification failed:', err);
    res.status(401).json({error: 'Session expired or invalid. Please sign in again.'});
  }
}

function handleGeminiError(res: Response, err: unknown) {
  const message = err instanceof Error ? err.message : 'Unexpected Gemini API error';
  console.error('Gemini API error:', message);
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
    res.status(403).json({
      error: 'Gemini API key is invalid or missing. Check Settings > Secrets in AI Studio.',
    });
    return;
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    res.status(429).json({
      error: 'AI quota reached. Please wait a moment or check your billing quota in Settings > Secrets.',
    });
    return;
  }
  res.status(502).json({error: message});
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '15mb'}));

  // Ensure API responses are never cached in browser/SW public caches
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  app.get('/api/health', (_req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    res.json({
      ok: true,
      app: 'AMA_G AI',
      aiConfigured: Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY'),
    });
  });

  // 1. Optical Marks Scanner (Multimodal Image -> Structured Marks)
  app.post('/api/ai/scan-marks', requireTeacherAuth, async (req: AuthedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const {imageBase64, mimeType, assessmentTitle, maxScore} = req.body as {
      imageBase64?: string;
      mimeType?: string;
      assessmentTitle?: string;
      maxScore?: number;
    };

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({error: 'An image capture or upload is required to scan marks.'});
      return;
    }

    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];
    const safeMime = mimeType && allowedMimes.includes(mimeType) ? mimeType : 'image/jpeg';
    const safeMaxScore =
      typeof maxScore === 'number' && Number.isFinite(maxScore) && maxScore >= 1 && maxScore <= 1000
        ? maxScore
        : 100;
    const safeTitle =
      typeof assessmentTitle === 'string' && assessmentTitle.trim()
        ? assessmentTitle.trim().slice(0, 120)
        : 'Scanned Assessment';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction:
          'You are an accurate optical grading and mark-sheet transcription engine for educators. Extract every visible learner name, student ID/code, and numeric score from the mark sheet, test paper, or grade table image. If a total or max score is visible, respect it; otherwise use the provided maxScore. Never fabricate learners that are not present in the image.',
        input: [
          {
            type: 'image',
            mime_type: safeMime,
            data: imageBase64,
          },
          {
            type: 'text',
            text: `Extract all learner names, student codes (if shown, else generate sequential S-01, S-02), scores, and transcription notes from this image for "${safeTitle}" (default maxScore: ${safeMaxScore}).`,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              detectedTitle: {type: 'string'},
              detectedMaxScore: {type: 'number'},
              summaryNote: {type: 'string'},
              rows: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    studentCode: {type: 'string'},
                    studentName: {type: 'string'},
                    score: {type: 'number'},
                    maxScore: {type: 'number'},
                    confidence: {type: 'string', enum: ['high', 'medium', 'low']},
                    notes: {type: 'string'},
                  },
                  required: ['studentCode', 'studentName', 'score', 'maxScore', 'confidence'],
                },
              },
            },
            required: ['detectedTitle', 'detectedMaxScore', 'rows'],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 2. AI Test & Rubric Generator
  app.post('/api/ai/generate-test', requireTeacherAuth, async (req: AuthedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const {subject, gradeLevel, topic, questionCount, difficulty, questionTypes} = req.body as {
      subject?: string;
      gradeLevel?: string;
      topic?: string;
      questionCount?: number;
      difficulty?: string;
      questionTypes?: string[];
    };

    if (!subject?.trim() || !topic?.trim()) {
      res.status(400).json({error: 'Subject and topic are required to generate a test.'});
      return;
    }

    const count =
      typeof questionCount === 'number' && questionCount >= 1 && questionCount <= 30
        ? Math.round(questionCount)
        : 10;
    const safeGrade = (gradeLevel || 'High School').slice(0, 60);
    const safeDifficulty = (difficulty || 'Balanced').slice(0, 40);
    const safeTypes =
      Array.isArray(questionTypes) && questionTypes.length > 0
        ? questionTypes.slice(0, 5).join(', ')
        : 'Multiple Choice, Short Answer';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction:
          'You are a senior curriculum designer and assessment specialist. Create clear, rigorous, classroom-ready tests with unambiguous answer keys and concise marking rubrics.',
        input: `Generate a ${count}-question test for ${safeGrade} ${subject.trim()} on the topic "${topic.trim()}". Difficulty: ${safeDifficulty}. Include question styles: ${safeTypes}.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: {type: 'string'},
              instructions: {type: 'string'},
              durationMinutes: {type: 'integer'},
              totalMarks: {type: 'number'},
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    number: {type: 'integer'},
                    type: {type: 'string', enum: ['multiple_choice', 'short_answer', 'problem_solving']},
                    prompt: {type: 'string'},
                    options: {
                      type: 'array',
                      items: {type: 'string'},
                    },
                    correctAnswer: {type: 'string'},
                    rubricNote: {type: 'string'},
                    marks: {type: 'number'},
                  },
                  required: ['number', 'type', 'prompt', 'correctAnswer', 'marks'],
                },
              },
            },
            required: ['title', 'instructions', 'durationMinutes', 'totalMarks', 'questions'],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 3. AI Teaching Assistant (Lesson Plans, Rubrics, Feedback, Cohort Analysis)
  app.post('/api/ai/assistant', requireTeacherAuth, async (req: AuthedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const {mode, prompt, context} = req.body as {
      mode?: string;
      prompt?: string;
      context?: string;
    };

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({error: 'Please enter a teaching prompt.'});
      return;
    }

    const systemMap: Record<string, string> = {
      lesson:
        'You are AMA_G AI, an instructional design assistant. Produce structured, classroom-ready lesson plans with learning objectives, pacing, guided practice, and exit checks.',
      rubric:
        'You are AMA_G AI, an assessment rubric architect. Produce clean, measurable grading rubrics with criterion levels and point distributions.',
      feedback:
        'You are AMA_G AI, an empathetic educator coach. Write constructive, actionable learner feedback highlighting strengths and specific next steps.',
      analyze:
        'You are AMA_G AI, an academic data analyst. Interpret class performance figures, spot misconception patterns, and recommend targeted interventions.',
    };

    const selectedSystem = systemMap[mode || 'lesson'] || systemMap.lesson;
    const fullPrompt = context?.trim()
      ? `Classroom Context:\n${context.trim().slice(0, 4000)}\n\nTeacher Request:\n${prompt.trim().slice(0, 4000)}`
      : prompt.trim().slice(0, 4000);

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction: selectedSystem,
        input: fullPrompt,
      });

      res.json({
        reply: interaction.output_text || 'No response generated.',
      });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 4. Smart Lesson Plan Photo / PDF / Word Scanner (Layout-Preserving Extraction)
  const lessonPlanLayoutSchema = {
    type: 'object',
    properties: {
      documentTitle: {type: 'string'},
      schoolHeader: {type: 'string'},
      hasSchoolLogo: {type: 'boolean'},
      logoCaption: {type: 'string'},
      pageOrientation: {type: 'string', enum: ['portrait', 'landscape']},
      fontStyle: {type: 'string', enum: ['sans', 'serif', 'mono']},
      borderStyle: {type: 'string', enum: ['grid', 'boxed', 'minimal']},
      spacingStyle: {type: 'string', enum: ['compact', 'standard', 'relaxed']},
      detectedNotes: {type: 'string'},
      sections: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: {type: 'string'},
            kind: {
              type: 'string',
              enum: [
                'header_banner',
                'metadata_grid',
                'table',
                'text_section',
                'checklist',
                'signature_row',
              ],
            },
            heading: {type: 'string'},
            columns: {type: 'integer'},
            columnWidths: {type: 'array', items: {type: 'number'}},
            tableHeaders: {type: 'array', items: {type: 'string'}},
            tableRows: {
              type: 'array',
              items: {
                type: 'array',
                items: {type: 'string'},
              },
            },
            bodyText: {type: 'string'},
          },
          required: ['id', 'kind', 'heading', 'columns'],
        },
      },
    },
    required: [
      'documentTitle',
      'schoolHeader',
      'hasSchoolLogo',
      'pageOrientation',
      'fontStyle',
      'borderStyle',
      'spacingStyle',
      'sections',
    ],
  };

  app.post(
    '/api/ai/scan-lesson-plan',
    requireTeacherAuth,
    async (req: AuthedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini AI is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const {fileBase64, mimeType, fileName} = req.body as {
        fileBase64?: string;
        mimeType?: string;
        fileName?: string;
      };

      if (!fileBase64 || typeof fileBase64 !== 'string') {
        res.status(400).json({
          error: 'Please capture a lesson plan photo or upload a PDF, Word (.docx), or image file.',
        });
        return;
      }

      const lowerName = (fileName || '').toLowerCase();
      const safeMime = (mimeType || '').toLowerCase();
      const isDocx =
        safeMime.includes('wordprocessingml') || lowerName.endsWith('.docx');
      const isPdf = safeMime === 'application/pdf' || lowerName.endsWith('.pdf');
      const isText = safeMime.startsWith('text/') || lowerName.endsWith('.txt');

      const systemInstruction =
        'You are an expert educational document layout analyst and OCR transcription specialist. ' +
        'Analyze the uploaded lesson plan (which may be a printed page, handwritten sheet, PDF, or Word HTML). ' +
        'Reproduce its EXACT structural layout: preserve original headings, school header text, whether a school logo/crest is visible, ' +
        'page orientation (portrait or landscape), font feel, border style (grid/boxed/minimal), spacing, exact section order, ' +
        'multi-column metadata grids (such as Subject | Grade | Date | Duration), and every table with its exact columns, headers, row arrangement, and approximate column percentage widths. ' +
        'Never collapse tables into plain paragraphs—represent every tabular section as kind "table", "metadata_grid", or "signature_row" with matching column counts across rows.';

      try {
        let modelInput: Array<Record<string, unknown>>;

        if (isDocx) {
          const buffer = Buffer.from(fileBase64, 'base64');
          const result = await mammoth.convertToHtml({buffer});
          const htmlContent = (result.value || '').slice(0, 60000);
          modelInput = [
            {
              type: 'text',
              text: `Analyze this HTML extracted from Word document "${fileName || 'lesson_plan.docx'}" and map its exact headings, tables, rows, columns, and section order into the layout schema:\n\n${htmlContent}`,
            },
          ];
        } else if (isText) {
          const decodedText = Buffer.from(fileBase64, 'base64').toString('utf-8').slice(0, 40000);
          modelInput = [
            {
              type: 'text',
              text: `Analyze this lesson plan document text ("${fileName || 'lesson_plan.txt'}") and reproduce its headings, tables, and section order:\n\n${decodedText}`,
            },
          ];
        } else if (isPdf) {
          modelInput = [
            {
              type: 'document',
              mime_type: 'application/pdf',
              data: fileBase64,
            },
            {
              type: 'text',
              text: 'Analyze every page, header, table, column arrangement, row order, and text section of this PDF lesson plan and map it faithfully into the structured layout schema.',
            },
          ];
        } else {
          const allowedImageMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];
          const finalImageMime = allowedImageMimes.includes(safeMime) ? safeMime : 'image/jpeg';
          modelInput = [
            {
              type: 'image',
              mime_type: finalImageMime,
              data: fileBase64,
            },
            {
              type: 'text',
              text: 'Carefully transcribe this printed or handwritten lesson plan image. Preserve exact headings, tables, columns, rows, metadata boxes, signature lines, page orientation, border style, and section order.',
            },
          ];
        }

        const interaction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          store: false,
          system_instruction: systemInstruction,
          input: modelInput as never,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: lessonPlanLayoutSchema,
          },
        });

        const rawText = interaction.output_text?.trim() || '{}';
        const parsed = JSON.parse(rawText);
        res.json({layout: parsed});
      } catch (err) {
        handleGeminiError(res, err);
      }
    }
  );

  // 5. Generate New Lesson Plan Strictly Preserving Original Layout
  app.post(
    '/api/ai/regenerate-lesson-plan',
    requireTeacherAuth,
    async (req: AuthedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini AI is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const {layout, newTopic, newGradeLevel, newDuration, instructions} = req.body as {
        layout?: Record<string, unknown>;
        newTopic?: string;
        newGradeLevel?: string;
        newDuration?: string;
        instructions?: string;
      };

      if (!layout || !newTopic?.trim()) {
        res.status(400).json({
          error: 'An extracted lesson plan layout and a new lesson topic are required.',
        });
        return;
      }

      const systemInstruction =
        'You are AMA_G AI, an instructional designer specializing in strict document layout preservation. ' +
        'You are given an existing LessonPlanLayoutDocument template extracted from a teacher’s original plan. ' +
        'Your task is to generate fresh, high-quality lesson plan content for the requested topic while keeping the EXACT same layout structure: ' +
        'preserve pageOrientation, fontStyle, borderStyle, spacingStyle, schoolHeader, exact section order, exact section kinds, exact column counts, columnWidths, and exact tableHeaders. ' +
        'Keep the number of cells per row identical to the template column count so tables render identically to the teacher’s original sheet.';

      try {
        const interaction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          store: false,
          system_instruction: systemInstruction,
          input: `Original Lesson Plan Layout Template (MUST PRESERVE STRUCTURE):\n${JSON.stringify(layout).slice(0, 35000)}\n\nNew Lesson Details:\n- Topic / Subject Focus: ${newTopic.trim().slice(0, 400)}\n- Grade / Class Level: ${(newGradeLevel || 'Keep template level').slice(0, 80)}\n- Duration: ${(newDuration || 'Keep template duration').slice(0, 60)}\n- Additional Teacher Notes: ${(instructions || 'None').slice(0, 1200)}`,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: lessonPlanLayoutSchema,
          },
        });

        const rawText = interaction.output_text?.trim() || '{}';
        const parsed = JSON.parse(rawText);
        res.json({layout: parsed});
      } catch (err) {
        handleGeminiError(res, err);
      }
    }
  );

  // 6. Crash-Free AI Narrator TTS (Preset Guide Scripts — Available on Welcome & Hub)
  app.post('/api/ai/narrate-preset', async (req: Request, res: Response) => {
    const audioAi = getAudioGeminiClient();
    if (!audioAi) {
      res.status(503).json({
        error: 'Gemini AI Narrator audio is not configured.',
      });
      return;
    }

    const {presetId, voice} = req.body as {presetId?: string; voice?: string};
    const scriptText = presetId ? PRESET_NARRATOR_SCRIPTS[presetId] : undefined;
    if (!scriptText) {
      res.status(400).json({error: 'Unknown narrator preset.'});
      return;
    }

    const safeVoice: TtsVoice = ALLOWED_TTS_VOICES.includes(voice as TtsVoice)
      ? (voice as TtsVoice)
      : 'Kore';
    const cacheKey = `preset:${presetId}:${safeVoice}`;
    const cached = ttsAudioCache.get(cacheKey);
    if (cached) {
      res.json({audioBase64: cached, mimeType: 'audio/wav'});
      return;
    }

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: scriptText,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Warm, calm, articulate educational assistant',
              },
            ],
          },
        ],
        response_format: {type: 'audio'},
        generation_config: {
          speech_config: [{language: 'en-US', voice: safeVoice}],
        },
        store: false,
      });

      const data = interaction.output_audio?.data;
      if (!data) {
        res.status(502).json({error: 'No audio was returned by narrator service.'});
        return;
      }
      cacheTtsAudio(cacheKey, data);
      res.json({audioBase64: data, mimeType: 'audio/wav'});
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 7. Crash-Free AI Narrator TTS (Authenticated Dynamic Captions & Notes)
  app.post('/api/ai/narrate', requireTeacherAuth, async (req: AuthedRequest, res: Response) => {
    const audioAi = getAudioGeminiClient();
    if (!audioAi) {
      res.status(503).json({
        error: 'Gemini AI Narrator audio is not configured.',
      });
      return;
    }

    const {text, voice} = req.body as {text?: string; voice?: string};
    const cleanText = typeof text === 'string' ? text.trim().slice(0, 1000) : '';
    if (!cleanText) {
      res.status(400).json({error: 'Narration text is required.'});
      return;
    }

    const safeVoice: TtsVoice = ALLOWED_TTS_VOICES.includes(voice as TtsVoice)
      ? (voice as TtsVoice)
      : 'Kore';
    const cacheKey = `text:${safeVoice}:${cleanText}`;
    const cached = ttsAudioCache.get(cacheKey);
    if (cached) {
      res.json({audioBase64: cached, mimeType: 'audio/wav'});
      return;
    }

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: cleanText,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Warm, calm, clear teaching assistant',
              },
            ],
          },
        ],
        response_format: {type: 'audio'},
        generation_config: {
          speech_config: [{language: 'en-US', voice: safeVoice}],
        },
        store: false,
      });

      const data = interaction.output_audio?.data;
      if (!data) {
        res.status(502).json({error: 'No audio was returned by narrator service.'});
        return;
      }
      cacheTtsAudio(cacheKey, data);
      res.json({audioBase64: data, mimeType: 'audio/wav'});
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 8. AMA_G AI Teaching Companion (Multi-turn conversational chat + intelligent app navigation)
  app.post('/api/ai/companion-chat', requireTeacherAuth, async (req: AuthedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const {messages, classroomContext, mode} = req.body as {
      messages?: {role?: string; text?: string}[];
      classroomContext?: string;
      mode?: 'chat' | 'voice' | 'live' | 'coach';
    };

    const history = Array.isArray(messages)
      ? messages
          .filter(
            (m): m is {role: 'user' | 'assistant'; text: string} =>
              (m?.role === 'user' || m?.role === 'assistant') &&
              typeof m.text === 'string' &&
              m.text.trim().length > 0
          )
          .slice(-14)
      : [];

    if (history.length === 0) {
      res.status(400).json({error: 'At least one message is required.'});
      return;
    }

    const transcript = history
      .map((m) => `${m.role === 'user' ? 'Teacher' : 'AMA_G AI Assistant'}: ${m.text.trim().slice(0, 1500)}`)
      .join('\n\n');

    const safeContext =
      typeof classroomContext === 'string' && classroomContext.trim()
        ? classroomContext.trim().slice(0, 800)
        : 'No active classroom filter selected.';
    const safeMode = mode || 'chat';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction:
          'You are AMA_G AI ASSISTANT ("Your Personal Intelligent Teaching Companion."), created by young innovator Lucas Amagola (K.S.S., Walvis Bay, Namibia). ' +
          'Your personality is friendly, intelligent, respectful, encouraging, professional, patient, and strictly focused on supporting teachers. ' +
          'You help educators with teaching strategies, test & exam preparation, lesson planning, marking guidance, classroom activities, workload organization, assessment prep, and using AMA_G AI. ' +
          'REAL ACTIVE AMA_G AI SECTIONS YOU CAN NAVIGATE TO:\n' +
          '- "scanner": Optical Marks Scanner (scan paper/handwritten mark sheets with camera or upload photo, verify scores, export to Excel)\n' +
          '- "tests": AI Test, Memorandum & Worksheet Generator (set subject/grade/topic/difficulty/question mix, generate Student PDF and Teacher Memorandum PDF)\n' +
          '- "excel": Smart Mark Calculator / Dynamic Excel Generator (auto percentages, pass rates, averages, offline .xlsx and PDF exports)\n' +
          '- "assistant": AI Tools & Smart Lesson Plan Photo Scanner (preserve existing lesson plan table layouts, write rubrics, draft report card comments, cohort analysis)\n' +
          '- "dashboard": Teacher Dashboard (create classes, register learner rosters, reopen documents)\n' +
          '- "roadmap": Upcoming Features & Early Access (MP4 explainer video, teacher feature suggestions for needed changes, planned pricing notice, upcoming coming-soon parent concepts)\n' +
          '- "about": About the Creator (Lucas Amagola, K.S.S., Walvis Bay, Namibia)\n' +
          '- "settings": Settings (AI Narrator controls, replay Welcome, coach preferences)\n' +
          'CRITICAL ACCURACY RULES:\n' +
          '1. NEVER claim unbuilt Coming Soon features (like Parent Communication, Parent Portal, Online Parents Meetings, or Teacher-Controlled Classroom Parent Messaging) are active right now—always describe them honestly as Coming Soon / Planned.\n' +
          '2. NEVER tell a teacher you automatically submitted marks, deleted data, or edited student records for them—you only guide and open the right section.\n' +
          '3. In "live" or "voice" mode, keep replies natural, clear, conversational, and concise (2-5 sentences unless asked for step-by-step detail) so they sound great read aloud.\n' +
          '4. If the teacher asks to do a task supported by one of the sections above (e.g., "I need to create a test for Grade 5", "scan marks", "lesson plan", "calculate marks", "guide me", "watch video", "upcoming features", "suggest a feature"), set navigateToTab to that section and provide a clear navigationLabel and concise tourSteps id ("test-tour", "scanner-tour", "excel-tour", "lesson-tour", "dashboard-tour", or "none").',
        input:
          `Interaction mode: ${safeMode}\nTeacher workspace summary: ${safeContext}\n\nConversation:\n${transcript}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: {type: 'string'},
              navigateToTab: {
                type: 'string',
                enum: [
                  'none',
                  'dashboard',
                  'scanner',
                  'excel',
                  'tests',
                  'assistant',
                  'roadmap',
                  'about',
                  'settings',
                ],
              },
              testFocus: {
                type: 'string',
                enum: ['none', 'test', 'memorandum', 'worksheet'],
              },
              assistantCategory: {
                type: 'string',
                enum: ['none', 'lesson', 'rubric', 'feedback', 'analyze'],
              },
              navigationLabel: {type: 'string'},
              navigationReason: {type: 'string'},
              tourId: {
                type: 'string',
                enum: [
                  'none',
                  'full-app',
                  'test-tour',
                  'scanner-tour',
                  'excel-tour',
                  'lesson-tour',
                  'dashboard-tour',
                ],
              },
            },
            required: ['reply', 'navigateToTab'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text || '{}') as {
        reply?: string;
        navigateToTab?: string;
        testFocus?: string;
        assistantCategory?: string;
        navigationLabel?: string;
        navigationReason?: string;
        tourId?: string;
      };

      res.json({
        reply:
          typeof parsed.reply === 'string' && parsed.reply.trim()
            ? parsed.reply.trim()
            : 'I am here to help! Tell me what subject, grade, or task you are preparing today.',
        navigateToTab: parsed.navigateToTab || 'none',
        testFocus: parsed.testFocus || 'none',
        assistantCategory: parsed.assistantCategory || 'none',
        navigationLabel: parsed.navigationLabel || '',
        navigationReason: parsed.navigationReason || '',
        tourId: parsed.tourId || 'none',
      });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 9. Speech-to-Text Transcription (Gemini 3.5 Transcribe fallback & reliability layer)
  app.post('/api/ai/transcribe-voice', requireTeacherAuth, async (req: AuthedRequest, res: Response) => {
    const audioAi = getAudioGeminiClient();
    if (!audioAi) {
      res.status(503).json({
        error: 'Voice transcription service is not configured.',
      });
      return;
    }

    const {audioBase64, mimeType} = req.body as {
      audioBase64?: string;
      mimeType?: string;
    };

    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({error: 'Recorded audio data is required.'});
      return;
    }

    const normalizedMime = (mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    const allowedAudioMimes = [
      'audio/webm',
      'audio/mp4',
      'audio/ogg',
      'audio/wav',
      'audio/mp3',
      'audio/mpeg',
      'audio/x-m4a',
    ];
    const safeMime = allowedAudioMimes.includes(normalizedMime) ? normalizedMime : 'audio/webm';

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: safeMime,
          },
          {
            type: 'text',
            text: 'Transcribe the teacher speech accurately as clean natural text. Return only the spoken words without timestamps or speaker labels.',
          },
        ],
        store: false,
      });

      const transcript = (interaction.output_text || '').trim();
      res.json({transcript});
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  const httpServer = createServer(app);

  if (!isProduction) {
    const disableHmr =
      process.env.DISABLE_HMR === 'true' ||
      Boolean(process.env.APP_URL?.includes('.run.app'));
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: disableHmr ? false : {server: httpServer},
        hmr: disableHmr ? false : true,
      },
      appType: 'spa',
    });

    if (disableHmr) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript');
        res.setHeader('Cache-Control', 'no-store');
        res.send(`
const sheetsMap = new Map();
let lastInsertedStyle;
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const {search, hash} = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
if (typeof customElements !== 'undefined' && !customElements.get('vite-error-overlay')) {
  customElements.define('vite-error-overlay', ErrorOverlay);
}
`);
      });
    }

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`AMA_G AI server running at http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AMA_G AI server:', err);
  process.exit(1);
});
