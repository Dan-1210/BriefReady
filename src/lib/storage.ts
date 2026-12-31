import type { AnalysisResult, DraftRecord } from '../types';
import {
  normalizeLanguageCode,
  normalizeOutputLanguagePreference,
  type OutputLanguagePreference,
} from './languages';
import { decodeHtmlEntities } from './text';

const DRAFTS_STORAGE_KEY = 'briefready_drafts_v1';
const ACTIVE_SESSION_KEY = 'briefready_active_session_v1';

export interface ActiveSessionState {
  activeDraftId: string | null;
  draftTitle: string;
  originalRequest: string;
  analysis: AnalysisResult | null;
  outputLanguagePreference?: OutputLanguagePreference;
  hasUnsavedChanges: boolean;
}

export interface StorageResult<T> {
  ok: boolean;
  data: T;
  error?: string;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeAnalysisEntities(analysis: AnalysisResult): AnalysisResult {
  const cleanStr = (s: string) => decodeHtmlEntities(s);
  const cleanNullable = (s: string | null) => (s ? decodeHtmlEntities(s) : null);
  const cleanArr = (arr?: string[]) => (Array.isArray(arr) ? arr.map(cleanStr) : []);

  return {
    ...analysis,
    suggestedTitle: cleanStr(analysis.suggestedTitle ?? ''),
    requirements: Array.isArray(analysis.requirements)
      ? analysis.requirements.map((r) => ({
          ...r,
          title: cleanStr(r.title),
          detail: cleanStr(r.detail),
          evidence: cleanNullable(r.evidence),
          reviewReason: cleanNullable(r.reviewReason),
        }))
      : [],
    ambiguities: Array.isArray(analysis.ambiguities)
      ? analysis.ambiguities.map((a) => ({
          ...a,
          phrase: cleanStr(a.phrase),
          whyAmbiguous: cleanStr(a.whyAmbiguous),
          clarificationNeeded: cleanStr(a.clarificationNeeded),
          reviewReason: cleanNullable(a.reviewReason),
        }))
      : [],
    clarificationQuestions: Array.isArray(analysis.clarificationQuestions)
      ? analysis.clarificationQuestions.map((q) => ({
          ...q,
          question: cleanStr(q.question),
          rationale: cleanStr(q.rationale),
          relatedItem: cleanNullable(q.relatedItem),
          clientAnswer: cleanStr(q.clientAnswer ?? ''),
          confirmedAnswer: q.confirmedAnswer ? cleanStr(q.confirmedAnswer) : null,
          confirmedAt: q.confirmedAt ? cleanStr(q.confirmedAt) : null,
        }))
      : [],
    projectBrief: {
      overview: cleanStr(analysis.projectBrief?.overview ?? 'To be confirmed'),
      objectives: cleanArr(analysis.projectBrief?.objectives),
      confirmedRequirements: cleanArr(analysis.projectBrief?.confirmedRequirements),
      featuresAndFunctionality: cleanArr(analysis.projectBrief?.featuresAndFunctionality),
      deliverables: cleanArr(analysis.projectBrief?.deliverables),
      technicalRequirements: cleanArr(analysis.projectBrief?.technicalRequirements),
      constraints: cleanArr(analysis.projectBrief?.constraints),
      timelineAndDeadlines: cleanStr(
        analysis.projectBrief?.timelineAndDeadlines ?? 'To be confirmed'
      ),
      responsibilities: cleanArr(analysis.projectBrief?.responsibilities),
      unresolvedDecisions: cleanArr(analysis.projectBrief?.unresolvedDecisions),
      suggestions: cleanArr(analysis.projectBrief?.suggestions),
    },
    deliverablesChecklist: Array.isArray(analysis.deliverablesChecklist)
      ? analysis.deliverablesChecklist.map((d) => ({
          ...d,
          title: cleanStr(d.title),
          description: cleanStr(d.description),
          evidence: cleanNullable(d.evidence),
          reviewReason: d.reviewReason ? cleanStr(d.reviewReason) : null,
        }))
      : [],
    detectedLanguage: normalizeLanguageCode(analysis.detectedLanguage) ?? undefined,
    outputLanguage: normalizeLanguageCode(analysis.outputLanguage) ?? undefined,
    requestedOutputLanguage: analysis.requestedOutputLanguage
      ? normalizeOutputLanguagePreference(analysis.requestedOutputLanguage)
      : undefined,
    baseline: analysis.baseline
      ? {
          requirements: Array.isArray(analysis.baseline.requirements)
            ? analysis.baseline.requirements.map((r) => ({
                ...r,
                title: cleanStr(r.title),
                detail: cleanStr(r.detail),
                evidence: cleanNullable(r.evidence),
                reviewReason: cleanNullable(r.reviewReason),
              }))
            : [],
          projectBrief: {
            overview: cleanStr(analysis.baseline.projectBrief?.overview ?? 'To be confirmed'),
            objectives: cleanArr(analysis.baseline.projectBrief?.objectives),
            confirmedRequirements: cleanArr(analysis.baseline.projectBrief?.confirmedRequirements),
            featuresAndFunctionality: cleanArr(
              analysis.baseline.projectBrief?.featuresAndFunctionality
            ),
            deliverables: cleanArr(analysis.baseline.projectBrief?.deliverables),
            technicalRequirements: cleanArr(analysis.baseline.projectBrief?.technicalRequirements),
            constraints: cleanArr(analysis.baseline.projectBrief?.constraints),
            timelineAndDeadlines: cleanStr(
              analysis.baseline.projectBrief?.timelineAndDeadlines ?? 'To be confirmed'
            ),
            responsibilities: cleanArr(analysis.baseline.projectBrief?.responsibilities),
            unresolvedDecisions: cleanArr(analysis.baseline.projectBrief?.unresolvedDecisions),
            suggestions: cleanArr(analysis.baseline.projectBrief?.suggestions),
          },
          deliverablesChecklist: Array.isArray(analysis.baseline.deliverablesChecklist)
            ? analysis.baseline.deliverablesChecklist.map((d) => ({
                ...d,
                title: cleanStr(d.title),
                description: cleanStr(d.description),
                evidence: cleanNullable(d.evidence),
                reviewReason: d.reviewReason ? cleanStr(d.reviewReason) : null,
              }))
            : [],
        }
      : undefined,
  };
}

function isValidDraftRecord(value: unknown): value is DraftRecord {
  if (!isObject(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.originalRequest === 'string' &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string' &&
    isObject(value.analysis) &&
    Array.isArray(value.analysis.requirements) &&
    isObject(value.analysis.projectBrief)
  );
}

export function generateDraftId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function loadDrafts(): StorageResult<DraftRecord[]> {
  try {
    const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) {
      return { ok: true, data: [] };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return {
        ok: false,
        data: [],
        error: 'Saved drafts in browser storage could not be read and were ignored.',
      };
    }
    const valid = parsed.filter(isValidDraftRecord).map((draft) => ({
      ...draft,
      title: decodeHtmlEntities(draft.title),
      analysis: sanitizeAnalysisEntities(draft.analysis),
      outputLanguagePreference: draft.outputLanguagePreference
        ? normalizeOutputLanguagePreference(draft.outputLanguagePreference)
        : undefined,
    }));
    valid.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return {
      ok: true,
      data: valid,
      error:
        valid.length < parsed.length
          ? 'One or more older draft entries were invalid and skipped.'
          : undefined,
    };
  } catch {
    return {
      ok: false,
      data: [],
      error: 'Browser Local Storage is unavailable or contains unreadable draft data.',
    };
  }
}

export function persistDrafts(drafts: DraftRecord[]): StorageResult<DraftRecord[]> {
  try {
    window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
    return { ok: true, data: drafts };
  } catch {
    return {
      ok: false,
      data: drafts,
      error:
        'Could not save drafts to Browser Local Storage. Storage may be full or disabled in this browser mode.',
    };
  }
}

export function loadActiveSession(): ActiveSessionState | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed)) return null;
    const rawAnalysis = isObject(parsed.analysis)
      ? (parsed.analysis as unknown as AnalysisResult)
      : null;
    return {
      activeDraftId: typeof parsed.activeDraftId === 'string' ? parsed.activeDraftId : null,
      draftTitle:
        typeof parsed.draftTitle === 'string' ? decodeHtmlEntities(parsed.draftTitle) : '',
      originalRequest:
        typeof parsed.originalRequest === 'string' ? parsed.originalRequest : '',
      analysis: rawAnalysis ? sanitizeAnalysisEntities(rawAnalysis) : null,
      outputLanguagePreference: normalizeOutputLanguagePreference(
        parsed.outputLanguagePreference
      ),
      hasUnsavedChanges: Boolean(parsed.hasUnsavedChanges),
    };
  } catch {
    return null;
  }
}

export function saveActiveSession(state: ActiveSessionState): void {
  try {
    window.localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(state));
  } catch {
    // Fail silently for background session snapshot; explicit saves surface errors
  }
}

export function clearActiveSession(): void {
  try {
    window.localStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
