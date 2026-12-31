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
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  ActivityRecord,
  AgentConfigRecord,
  KnowledgeDocRecord,
  MissionRecord,
  ReportRecord,
  UserProfileRecord,
  WorkflowRecord,
  WorkspaceRecord,
} from '../shared/types';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function cleanValue(val: unknown): unknown {
  if (Array.isArray(val)) {
    return val.map((item) => cleanValue(item)).filter((item) => item !== undefined);
  }
  if (
    val !== null &&
    typeof val === 'object' &&
    Object.getPrototypeOf(val) === Object.prototype
  ) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) out[k] = cleanValue(v);
    }
    return out;
  }
  return val;
}

function cleanObj<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return cleanValue(obj) as Record<string, unknown>;
}

// --- User Profile ---
export async function getOrCreateUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfileRecord;
    }
    const payload = cleanObj({
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Executive User').slice(0, 120),
      email: user.email || undefined,
      photoURL: user.photoURL || undefined,
      role: 'ceo',
      theme: 'dark',
      defaultModel: 'gemini-helium',
      notificationsEnabled: true,
      reducedMotion: false,
      onboardingComplete: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(ref, payload);
    return {
      ...payload,
      uid: user.uid,
      displayName: String(payload.displayName),
      theme: 'dark',
    } as UserProfileRecord;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserProfileRecord,
      | 'displayName'
      | 'role'
      | 'theme'
      | 'notificationsEnabled'
      | 'reducedMotion'
      | 'activeWorkspaceId'
      | 'onboardingComplete'
    >
  >
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...cleanObj(updates as Record<string, unknown>),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Workspaces ---
export async function listWorkspaces(uid: string): Promise<WorkspaceRecord[]> {
  try {
    const q = query(collection(db, 'workspaces'), where('ownerId', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkspaceRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'workspaces');
  }
}

export async function createWorkspace(
  uid: string,
  input: { name: string; description: string; accent: 'teal' | 'cyan' | 'emerald' }
): Promise<WorkspaceRecord> {
  const id = makeId('ws');
  const path = `workspaces/${id}`;
  try {
    const payload = {
      ownerId: uid,
      name: input.name.trim().slice(0, 100),
      description: input.description.trim().slice(0, 400),
      accent: input.accent,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'workspaces', id), payload);
    return {
      id,
      ownerId: uid,
      name: payload.name,
      description: payload.description,
      accent: payload.accent,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// --- Missions ---
export async function listMissions(uid: string): Promise<MissionRecord[]> {
  try {
    const q = query(collection(db, 'missions'), where('ownerId', '==', uid), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MissionRecord, 'id'>) }))
      .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'missions');
  }
}

export async function createMissionRecord(
  uid: string,
  data: Omit<MissionRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = makeId('msn');
  try {
    await setDoc(
      doc(db, 'missions', id),
      cleanObj({
        ownerId: uid,
        workspaceId: data.workspaceId,
        title: data.title.slice(0, 160),
        objective: data.objective.slice(0, 8000),
        mode: data.mode,
        priority: data.priority,
        researchDepth: data.researchDepth,
        outputFormat: data.outputFormat,
        status: data.status,
        progress: Math.max(0, Math.min(100, Math.round(data.progress))),
        selectedDepartments: (data.selectedDepartments ?? []).slice(0, 15),
        urls: (data.urls ?? []).slice(0, 15),
        attachmentNames: (data.attachmentNames ?? []).slice(0, 15),
        planSummary: data.planSummary?.slice(0, 4000),
        tasks: (data.tasks ?? []).slice(0, 30),
        logs: (data.logs ?? []).slice(-120),
        finalReport: data.finalReport?.slice(0, 180000),
        qualityScore: data.qualityScore,
        qualityNotes: data.qualityNotes?.slice(0, 3500),
        errorMessage: data.errorMessage?.slice(0, 1400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `missions/${id}`);
  }
}

export async function updateMissionRecord(
  id: string,
  updates: Partial<
    Pick<
      MissionRecord,
      | 'title'
      | 'status'
      | 'progress'
      | 'planSummary'
      | 'tasks'
      | 'logs'
      | 'finalReport'
      | 'qualityScore'
      | 'qualityNotes'
      | 'errorMessage'
    >
  >
) {
  try {
    const cleaned = cleanObj({
      ...updates,
      title: updates.title?.slice(0, 160),
      planSummary: updates.planSummary?.slice(0, 4000),
      tasks: updates.tasks?.slice(0, 30),
      logs: updates.logs?.slice(-120),
      finalReport: updates.finalReport?.slice(0, 180000),
      qualityNotes: updates.qualityNotes?.slice(0, 3500),
      errorMessage: updates.errorMessage?.slice(0, 1400),
      progress:
        updates.progress !== undefined
          ? Math.max(0, Math.min(100, Math.round(updates.progress)))
          : undefined,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'missions', id), cleaned);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `missions/${id}`);
  }
}

export async function deleteMissionRecord(id: string) {
  try {
    await deleteDoc(doc(db, 'missions', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `missions/${id}`);
  }
}

// --- Agent Configs ---
export async function listAgentConfigs(uid: string): Promise<AgentConfigRecord[]> {
  try {
    const q = query(collection(db, 'agentConfigs'), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AgentConfigRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'agentConfigs');
  }
}

export async function saveAgentConfig(
  uid: string,
  input: {
    departmentId: string;
    enabled: boolean;
    customInstructions: string;
    outputStyle: 'executive' | 'detailed' | 'technical' | 'concise';
  }
): Promise<AgentConfigRecord> {
  const id = `cfg_${uid}_${input.departmentId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  try {
    const ref = doc(db, 'agentConfigs', id);
    const data = {
      ownerId: uid,
      departmentId: input.departmentId,
      enabled: input.enabled,
      customInstructions: input.customInstructions.slice(0, 4000),
      outputStyle: input.outputStyle,
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, data);
    return {
      id,
      ownerId: uid,
      departmentId: input.departmentId,
      enabled: data.enabled,
      customInstructions: data.customInstructions,
      outputStyle: data.outputStyle,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `agentConfigs/${id}`);
  }
}

// --- Workflows ---
export async function listWorkflows(uid: string): Promise<WorkflowRecord[]> {
  try {
    const q = query(collection(db, 'workflows'), where('ownerId', '==', uid), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<WorkflowRecord, 'id'>) }))
      .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'workflows');
  }
}

export async function saveWorkflow(
  uid: string,
  input: Omit<WorkflowRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || makeId('wf');
  try {
    const ref = doc(db, 'workflows', id);
    if (existingId) {
      await updateDoc(
        ref,
        cleanObj({
          name: input.name.slice(0, 140),
          description: input.description?.slice(0, 600),
          triggerType: input.triggerType,
          scheduleLabel: input.scheduleLabel?.slice(0, 120),
          nodes: input.nodes.slice(0, 35),
          edges: input.edges.slice(0, 70),
          status: input.status,
          lastRunSummary: input.lastRunSummary?.slice(0, 9500),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await setDoc(
        ref,
        cleanObj({
          ownerId: uid,
          workspaceId: input.workspaceId,
          name: input.name.slice(0, 140),
          description: input.description?.slice(0, 600),
          triggerType: input.triggerType || 'manual',
          scheduleLabel: input.scheduleLabel?.slice(0, 120),
          nodes: input.nodes.slice(0, 35),
          edges: input.edges.slice(0, 70),
          status: input.status,
          lastRunSummary: input.lastRunSummary?.slice(0, 9500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workflows/${id}`);
  }
}

export async function deleteWorkflow(id: string) {
  try {
    await deleteDoc(doc(db, 'workflows', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workflows/${id}`);
  }
}

// --- Knowledge Base ---
export async function listKnowledgeDocs(uid: string): Promise<KnowledgeDocRecord[]> {
  try {
    const q = query(collection(db, 'knowledgeDocs'), where('ownerId', '==', uid), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<KnowledgeDocRecord, 'id'>) }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'knowledgeDocs');
  }
}

export async function createKnowledgeDoc(
  uid: string,
  input: Omit<KnowledgeDocRecord, 'id' | 'ownerId' | 'charCount' | 'createdAt'>
): Promise<string> {
  const id = makeId('kdoc');
  const content = input.content.slice(0, 110000);
  try {
    await setDoc(
      doc(db, 'knowledgeDocs', id),
      cleanObj({
        ownerId: uid,
        workspaceId: input.workspaceId,
        collectionName: input.collectionName.trim().slice(0, 100) || 'General',
        title: input.title.trim().slice(0, 200),
        content,
        sourceType: input.sourceType,
        tags: (input.tags ?? []).slice(0, 10),
        charCount: content.length,
        createdAt: serverTimestamp(),
      })
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `knowledgeDocs/${id}`);
  }
}

export async function deleteKnowledgeDoc(id: string) {
  try {
    await deleteDoc(doc(db, 'knowledgeDocs', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `knowledgeDocs/${id}`);
  }
}

// --- Reports ---
export async function listReports(uid: string): Promise<ReportRecord[]> {
  try {
    const q = query(collection(db, 'reports'), where('ownerId', '==', uid), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ReportRecord, 'id'>) }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reports');
  }
}

export async function createReportRecord(
  uid: string,
  input: Omit<ReportRecord, 'id' | 'ownerId' | 'createdAt'>
): Promise<string> {
  const id = makeId('rpt');
  try {
    await setDoc(
      doc(db, 'reports', id),
      cleanObj({
        ownerId: uid,
        workspaceId: input.workspaceId,
        missionId: input.missionId,
        departmentId: input.departmentId,
        title: input.title.slice(0, 200),
        category: input.category.slice(0, 80),
        summary: input.summary.slice(0, 1100),
        content: input.content.slice(0, 220000),
        format: input.format,
        sources: (input.sources ?? []).slice(0, 35),
        createdAt: serverTimestamp(),
      })
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
  }
}

export async function deleteReportRecord(id: string) {
  try {
    await deleteDoc(doc(db, 'reports', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `reports/${id}`);
  }
}

// --- Activities ---
export async function listActivities(uid: string): Promise<ActivityRecord[]> {
  try {
    const q = query(collection(db, 'activities'), where('ownerId', '==', uid), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityRecord, 'id'>) }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'activities');
  }
}

export async function logActivity(
  uid: string,
  input: Omit<ActivityRecord, 'id' | 'ownerId' | 'createdAt'>
): Promise<void> {
  const id = makeId('act');
  try {
    await setDoc(
      doc(db, 'activities', id),
      cleanObj({
        ownerId: uid,
        workspaceId: input.workspaceId,
        actor: input.actor.slice(0, 100),
        departmentId: input.departmentId,
        action: input.action.slice(0, 120),
        summary: input.summary.slice(0, 580),
        status: input.status,
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    console.warn('Activity log skipped:', err);
  }
}

export function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return ((ts as { seconds: number }).seconds || 0) * 1000;
  }
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') return Date.parse(ts) || 0;
  return 0;
}

export function formatRelativeTime(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return 'Just now';
  const sec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return new Date(ms).toLocaleDateString();
}
