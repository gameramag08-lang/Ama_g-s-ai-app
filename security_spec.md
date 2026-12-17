# AMA_G AI Security Specification (Phase 0)

## 1. Data Invariants
1. **Owner-Isolated Teacher Data**: Every `Classroom`, `Learner`, `Assessment`, and `AINote` belongs exclusively to a single verified teacher (`ownerId == request.auth.uid`). No teacher can read, list, update, or delete another teacher's records.
2. **Relational Integrity**: A `Learner` or `Assessment` cannot be created or reassigned to a `classId` unless that `/classes/{classId}` document exists and its `ownerId` equals `request.auth.uid`.
3. **Immutable Ownership & Creation Timestamps**: `ownerId` and `createdAt` can never be mutated after document creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Role Escalation Prevention**: `TeacherProfile.role` is strictly constrained to `'teacher'` on client writes; admin privileges (if any) live in a read-only `/admins/{uid}` collection.
5. **Terminal State Locking**: Once an `Assessment.status` reaches `'archived'`, non-admin updates are rejected unless restoring or modifying strictly within allowed non-archived state transitions.
6. **Bounded Resource Payloads**: Every string, ID, and array (`entries`, `questions`) has explicit upper bounds (`size()`), preventing oversized document or ID poisoning attacks.
7. **Zero Sensitive Data in Public Cache**: Workbox Service Worker caches only static application shell assets; `/api/*` uses `NetworkOnly`, and authenticated teacher/learner state is held in Firestore + UID-scoped local queue cleared on sign-out.

## 2. The Dirty Dozen Adversarial Payloads
1. **Unauthenticated Read/Write**: Read `/learners/{id}` without `request.auth` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Write `/classes/c1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Cross-Tenant List Scraping**: List `/learners` without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
4. **Owner Spoofing on Create**: Create `/classes/c2` with `ownerId: 'other-teacher-uid'` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection (Create)**: Create `/teachers/{uid}` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Role Self-Escalation**: Create or update `/teachers/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
7. **Orphaned Learner Record**: Create `/learners/l1` referencing nonexistent or another teacher's `classId` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Create `/classes/` with 500-char or invalid-character ID `'bad/id$123'` -> `PERMISSION_DENIED`.
9. **Client Timestamp Tampering**: Create `/aiNotes/n1` with backdated `createdAt` != `request.time` -> `PERMISSION_DENIED`.
10. **Owner Reassignment Update**: Update `/assessments/a1` attempting to mutate `ownerId` -> `PERMISSION_DENIED`.
11. **Terminal Status Bypass**: Update an `'archived'` assessment's `entries` or `maxScore` -> `PERMISSION_DENIED`.
12. **Unbounded Array / Payload Exhaustion**: Create `/assessments/a2` with `entries` exceeding `maxSize` (250 items) or `content` > 15,000 chars -> `PERMISSION_DENIED`.
