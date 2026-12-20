import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {User} from 'firebase/auth';
import {db, handleFirestoreError, OperationType} from './firebase';
import {
  enqueueOfflineMutation,
  getOfflineQueue,
  loadWorkspaceSnapshot,
  removeOfflineMutation,
  saveWorkspaceSnapshot,
} from './offlineQueue';
import type {AINote, Assessment, Classroom, Learner, TeacherProfile} from '../types/ama';

export function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function ensureTeacherProfile(user: User): Promise<TeacherProfile> {
  const ref = doc(db, 'teachers', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as TeacherProfile;
    }
    const profile: TeacherProfile = {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Educator').slice(0, 120),
      email: (user.email || '').slice(0, 200),
      schoolName: 'AMA_G Partner Academy',
      subjectArea: 'General Studies',
      role: 'teacher',
    };
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `teachers/${user.uid}`);
  }
}

export async function saveTeacherOnboardingSurvey(
  uid: string,
  data: {
    status: 'submitted' | 'skipped';
    source?: string;
    otherSource?: string;
    opinion?: string;
  }
): Promise<void> {
  const teacherRef = doc(db, 'teachers', uid);
  const safeSource = (data.source || 'Skipped').trim().slice(0, 60);
  const safeOther = (data.otherSource || '').trim().slice(0, 160);
  const safeOpinion = (data.opinion || '').trim().slice(0, 2000);

  const teacherUpdate: Record<string, unknown> = {
    onboardingSurveyStatus: data.status,
    updatedAt: serverTimestamp(),
  };
  if (data.status === 'submitted') {
    teacherUpdate.referralSource = safeSource;
    if (safeOther) teacherUpdate.referralOther = safeOther;
    if (safeOpinion) teacherUpdate.initialFeedback = safeOpinion;
  }

  try {
    await updateDoc(teacherRef, teacherUpdate);
    if (data.status === 'submitted') {
      const fbId = makeDocId('fb');
      const fbPayload: Record<string, unknown> = {
        ownerId: uid,
        source: safeSource,
        status: 'submitted',
        createdAt: serverTimestamp(),
      };
      if (safeOther) fbPayload.otherSource = safeOther;
      if (safeOpinion) fbPayload.opinion = safeOpinion;
      await setDoc(doc(db, 'feedback', fbId), fbPayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `teachers/${uid}`);
  }
}

export async function submitEarlyAccessFeedback(
  uid: string,
  data: {
    kind: 'feedback' | 'bug_report';
    category: string;
    message: string;
  }
): Promise<void> {
  const fbId = makeDocId(data.kind === 'bug_report' ? 'bug' : 'ea');
  const safeSource = (
    data.kind === 'bug_report' ? 'Early Access Problem Report' : 'Early Access Feedback'
  ).slice(0, 60);
  const safeOther = data.category.trim().slice(0, 160);
  const safeOpinion = data.message.trim().slice(0, 2000);
  if (!safeOpinion) {
    throw new Error('Please enter your feedback or problem description.');
  }

  const fbPayload: Record<string, unknown> = {
    ownerId: uid,
    source: safeSource,
    status: 'submitted',
    opinion: safeOpinion,
    createdAt: serverTimestamp(),
  };
  if (safeOther) {
    fbPayload.otherSource = safeOther;
  }

  try {
    await setDoc(doc(db, 'feedback', fbId), fbPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `feedback/${fbId}`);
  }
}

export interface FeatureSuggestionRecord {
  id: string;
  priority: string;
  neededArea: string;
  suggestion: string;
  createdAtIso: string;
}

export async function submitFeatureSuggestion(
  uid: string,
  data: {
    priority: 'Most Needed' | 'High Priority' | 'Helpful Improvement';
    neededArea: string;
    suggestion: string;
  }
): Promise<FeatureSuggestionRecord> {
  const fbId = makeDocId('sug');
  const safePriority = data.priority;
  const safeSource = `Feature Suggestion · ${safePriority}`.slice(0, 60);
  const safeArea = data.neededArea.trim().slice(0, 160) || 'General App Change';
  const safeSuggestion = data.suggestion.trim().slice(0, 2000);
  if (!safeSuggestion) {
    throw new Error('Please describe the feature or change you need most.');
  }

  const fbPayload: Record<string, unknown> = {
    ownerId: uid,
    source: safeSource,
    otherSource: safeArea,
    opinion: safeSuggestion,
    status: 'submitted',
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'feedback', fbId), fbPayload);
    return {
      id: fbId,
      priority: safePriority,
      neededArea: safeArea,
      suggestion: safeSuggestion,
      createdAtIso: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `feedback/${fbId}`);
  }
}

export async function loadMyFeatureSuggestions(uid: string): Promise<FeatureSuggestionRecord[]> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return [];
  }
  try {
    const snap = await getDocs(
      query(collection(db, 'feedback'), where('ownerId', '==', uid), limit(40))
    );
    const results: FeatureSuggestionRecord[] = [];
    for (const d of snap.docs) {
      const data = d.data() as {
        source?: unknown;
        otherSource?: unknown;
        opinion?: unknown;
        createdAt?: {toDate?: () => Date};
      };
      if (typeof data.source !== 'string' || !data.source.startsWith('Feature Suggestion')) {
        continue;
      }
      const priority = data.source.replace(/^Feature Suggestion\s*·?\s*/i, '').trim() || 'Most Needed';
      const createdAtIso =
        typeof data.createdAt?.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : '';
      results.push({
        id: d.id,
        priority,
        neededArea: typeof data.otherSource === 'string' && data.otherSource ? data.otherSource : 'General App Change',
        suggestion: typeof data.opinion === 'string' ? data.opinion : '',
        createdAtIso,
      });
    }
    results.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
    return results;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'feedback');
  }
}

export async function loadTeacherWorkspace(uid: string): Promise<{
  classes: Classroom[];
  learners: Learner[];
  assessments: Assessment[];
  aiNotes: AINote[];
  fromOfflineCache: boolean;
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const cached = await loadWorkspaceSnapshot(uid);
    return {
      classes: cached?.classes || [],
      learners: cached?.learners || [],
      assessments: cached?.assessments || [],
      aiNotes: cached?.aiNotes || [],
      fromOfflineCache: true,
    };
  }

  try {
    const [classSnap, learnerSnap, assessSnap, noteSnap] = await Promise.all([
      getDocs(query(collection(db, 'classes'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'learners'), where('ownerId', '==', uid), limit(250))),
      getDocs(query(collection(db, 'assessments'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'aiNotes'), where('ownerId', '==', uid), limit(100))),
    ]);

    const classes = classSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Classroom, 'id'>)}));
    const learners = learnerSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Learner, 'id'>)}));
    const assessments = assessSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Assessment, 'id'>)}));
    const aiNotes = noteSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<AINote, 'id'>)}));

    await saveWorkspaceSnapshot(uid, {
      classes,
      learners,
      assessments,
      aiNotes,
      savedAtIso: new Date().toISOString(),
    });

    return {classes, learners, assessments, aiNotes, fromOfflineCache: false};
  } catch (err) {
    const cached = await loadWorkspaceSnapshot(uid);
    if (cached && typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        classes: cached.classes,
        learners: cached.learners,
        assessments: cached.assessments,
        aiNotes: cached.aiNotes,
        fromOfflineCache: true,
      };
    }
    handleFirestoreError(err, OperationType.LIST, 'workspace');
  }
}

export async function createClassroomRecord(
  uid: string,
  data: {name: string; subject: string; gradeLevel: string; academicTerm?: string},
  isOnline: boolean
): Promise<Classroom> {
  const id = makeDocId('cls');
  const docData = {
    ownerId: uid,
    name: data.name.trim().slice(0, 120),
    subject: data.subject.trim().slice(0, 100),
    gradeLevel: data.gradeLevel.trim().slice(0, 60),
    academicTerm: (data.academicTerm || 'Term 1').trim().slice(0, 60),
    learnerCount: 0,
  };

  if (!isOnline) {
    await enqueueOfflineMutation(uid, {
      id: makeDocId('q'),
      type: 'create_class',
      docId: id,
      payload: docData,
      createdAtIso: new Date().toISOString(),
    });
    return {id, ...docData};
  }

  try {
    await setDoc(doc(db, 'classes', id), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {id, ...docData};
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `classes/${id}`);
  }
}

export async function createLearnerRecord(
  uid: string,
  data: {classId: string; studentCode: string; fullName: string; notes?: string},
  isOnline: boolean
): Promise<Learner> {
  const id = makeDocId('lrn');
  const docData: Record<string, unknown> = {
    ownerId: uid,
    classId: data.classId,
    studentCode: data.studentCode.trim().slice(0, 40),
    fullName: data.fullName.trim().slice(0, 120),
  };
  if (data.notes?.trim()) {
    docData.notes = data.notes.trim().slice(0, 500);
  }

  if (!isOnline) {
    await enqueueOfflineMutation(uid, {
      id: makeDocId('q'),
      type: 'create_learner',
      docId: id,
      payload: docData,
      createdAtIso: new Date().toISOString(),
    });
    return {id, ...(docData as Omit<Learner, 'id'>)};
  }

  try {
    await setDoc(doc(db, 'learners', id), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {id, ...(docData as Omit<Learner, 'id'>)};
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `learners/${id}`);
  }
}

function sanitizeFirestoreValue(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeFirestoreValue(item))
      .filter((item) => item !== undefined);
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const next = sanitizeFirestoreValue(v);
    if (next !== undefined) {
      clean[k] = next;
    }
  }
  return clean;
}

export async function saveAssessmentRecord(
  uid: string,
  data: Omit<Assessment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & {id?: string},
  isOnline: boolean
): Promise<Assessment> {
  const id = data.id || makeDocId('asmt');
  const clampedMaxScore = Math.max(
    1,
    Math.min(1000, Number.isFinite(Number(data.maxScore)) && Number(data.maxScore) > 0 ? Number(data.maxScore) : 100)
  );
  const payload: Record<string, unknown> = {
    ownerId: uid,
    classId: data.classId,
    title: (data.title || 'Untitled Assessment').trim().slice(0, 160),
    subject: (data.subject || 'General').trim().slice(0, 100),
    gradeLevel: (data.gradeLevel || 'General').trim().slice(0, 60),
    type: data.type,
    status: data.status,
    maxScore: clampedMaxScore,
  };
  if (data.entries) {
    payload.entries = sanitizeFirestoreValue(
      data.entries.slice(0, 250).map((e, idx) => ({
        studentCode: String(e.studentCode ?? `S-${String(idx + 1).padStart(2, '0')}`).slice(0, 40),
        studentName: String(e.studentName ?? `Learner ${idx + 1}`).slice(0, 120),
        score: Number.isFinite(Number(e.score)) ? Math.max(0, Number(e.score)) : 0,
        maxScore: Math.max(
          1,
          Math.min(1000, Number.isFinite(Number(e.maxScore)) && Number(e.maxScore) > 0 ? Number(e.maxScore) : clampedMaxScore)
        ),
        ...(e.confidence ? {confidence: e.confidence} : {}),
        ...(e.notes !== undefined && e.notes !== null && String(e.notes).trim()
          ? {notes: String(e.notes).slice(0, 300)}
          : {}),
      }))
    );
  }
  if (data.questions) {
    payload.questions = sanitizeFirestoreValue(
      data.questions.slice(0, 100).map((q, idx) => ({
        number: Number.isFinite(Number(q.number)) ? Math.max(1, Math.round(Number(q.number))) : idx + 1,
        type: q.type || 'short_answer',
        prompt: String(q.prompt ?? '').slice(0, 2000),
        ...(Array.isArray(q.options) && q.options.length > 0
          ? {options: q.options.map((opt) => String(opt ?? '').slice(0, 500))}
          : {}),
        correctAnswer: String(q.correctAnswer ?? '').slice(0, 1500),
        ...(q.rubricNote ? {rubricNote: String(q.rubricNote).slice(0, 800)} : {}),
        marks: Math.max(1, Math.min(200, Number.isFinite(Number(q.marks)) && Number(q.marks) > 0 ? Number(q.marks) : 1)),
      }))
    );
  }
  if (data.instructions?.trim()) payload.instructions = data.instructions.trim().slice(0, 1500);

  if (!isOnline) {
    await enqueueOfflineMutation(uid, {
      id: makeDocId('q'),
      type: 'save_assessment',
      docId: id,
      payload,
      createdAtIso: new Date().toISOString(),
    });
    return {id, ...(payload as Omit<Assessment, 'id'>)};
  }

  try {
    const ref = doc(db, 'assessments', id);
    const existingSnap = data.id ? await getDoc(ref) : null;
    if (existingSnap?.exists()) {
      const existingData = existingSnap.data();
      // Preserve existing status and classId on content updates so firestore.rules validation passes cleanly
      const safeUpdatePayload: Record<string, unknown> = {
        ...payload,
        classId: existingData.classId || payload.classId,
        status: existingData.status || payload.status,
        createdAt: existingData.createdAt,
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, safeUpdatePayload);
      return {id, ...(safeUpdatePayload as unknown as Omit<Assessment, 'id'>)};
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {id, ...(payload as Omit<Assessment, 'id'>)};
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `assessments/${id}`);
  }
}

export async function deleteAssessmentRecord(uid: string, id: string, isOnline: boolean): Promise<void> {
  if (!isOnline) {
    await enqueueOfflineMutation(uid, {
      id: makeDocId('q'),
      type: 'delete_assessment',
      docId: id,
      payload: {},
      createdAtIso: new Date().toISOString(),
    });
    return;
  }

  try {
    await deleteDoc(doc(db, 'assessments', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `assessments/${id}`);
  }
}

export async function renameAssessmentRecord(
  uid: string,
  assessment: Assessment,
  newTitle: string,
  isOnline: boolean
): Promise<Assessment> {
  const safeTitle = newTitle.trim().slice(0, 160);
  if (!safeTitle) {
    throw new Error('Document title cannot be empty.');
  }
  return saveAssessmentRecord(
    uid,
    {
      ...assessment,
      title: safeTitle,
    },
    isOnline
  );
}

export async function saveAINoteRecord(
  uid: string,
  data: {id?: string; title: string; category: AINote['category']; content: string},
  isOnline: boolean
): Promise<AINote> {
  const id = data.id || makeDocId('note');
  const payload = {
    ownerId: uid,
    title: data.title.trim().slice(0, 160),
    category: data.category,
    content: data.content.trim().slice(0, 38000),
  };

  if (!isOnline) {
    await enqueueOfflineMutation(uid, {
      id: makeDocId('q'),
      type: 'save_ai_note',
      docId: id,
      payload,
      createdAtIso: new Date().toISOString(),
    });
    return {id, ...payload};
  }

  try {
    const ref = doc(db, 'aiNotes', id);
    const existingSnap = data.id ? await getDoc(ref) : null;
    if (existingSnap?.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: existingSnap.data().createdAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {id, ...payload};
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `aiNotes/${id}`);
  }
}

export async function renameAINoteRecord(
  uid: string,
  note: AINote,
  newTitle: string,
  isOnline: boolean
): Promise<AINote> {
  const safeTitle = newTitle.trim().slice(0, 160);
  if (!safeTitle) {
    throw new Error('Document title cannot be empty.');
  }
  return saveAINoteRecord(
    uid,
    {
      id: note.id,
      title: safeTitle,
      category: note.category,
      content: note.content,
    },
    isOnline
  );
}

export async function deleteAINoteRecord(
  uid: string,
  id: string,
  isOnline: boolean
): Promise<void> {
  if (!isOnline) {
    await enqueueOfflineMutation(uid, {
      id: makeDocId('q'),
      type: 'delete_ai_note',
      docId: id,
      payload: {},
      createdAtIso: new Date().toISOString(),
    });
    return;
  }

  try {
    await deleteDoc(doc(db, 'aiNotes', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `aiNotes/${id}`);
  }
}

export async function flushOfflineQueue(uid: string): Promise<{synced: number; remaining: number}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const queue = await getOfflineQueue(uid);
    return {synced: 0, remaining: queue.length};
  }

  const queue = await getOfflineQueue(uid);
  let synced = 0;

  for (const item of queue) {
    try {
      if (item.type === 'create_class') {
        await setDoc(doc(db, 'classes', item.docId), {
          ...item.payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (item.type === 'create_learner') {
        await setDoc(doc(db, 'learners', item.docId), {
          ...item.payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (item.type === 'save_assessment') {
        const ref = doc(db, 'assessments', item.docId);
        const existingSnap = await getDoc(ref);
        await setDoc(ref, {
          ...item.payload,
          createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (item.type === 'save_ai_note') {
        const ref = doc(db, 'aiNotes', item.docId);
        const existingSnap = await getDoc(ref);
        await setDoc(ref, {
          ...item.payload,
          createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (item.type === 'delete_assessment') {
        await deleteDoc(doc(db, 'assessments', item.docId));
      } else if (item.type === 'delete_ai_note') {
        await deleteDoc(doc(db, 'aiNotes', item.docId));
      }

      await removeOfflineMutation(uid, item.id);
      synced += 1;
    } catch (err) {
      console.error('Failed to replay queued mutation:', item.id, err);
    }
  }

  const remainingQueue = await getOfflineQueue(uid);
  return {synced, remaining: remainingQueue.length};
}
