import { useEffect, useRef, useState, type ComponentType, type KeyboardEvent } from 'react';
import { Analytics } from '@vercel/analytics/react';
import {
  AlertCircle,
  Check,
  CheckSquare,
  FileCheck2,
  FileText,
  FolderOpen,
  HardDrive,
  HelpCircle,
  ListChecks,
  Menu,
  PlusCircle,
  Save,
  X,
} from 'lucide-react';
import type {
  AmbiguityItem,
  AnalysisResult,
  ApiErrorResponse,
  ClarificationQuestion,
  DeliverableChecklistItem,
  DraftRecord,
  ProjectBrief,
  RequirementItem,
  WorkspaceSection,
} from './types';
import { AnalysisApiError, fetchApiStatus, runRequestAnalysis } from './lib/api';
import type { OutputLanguagePreference } from './lib/languages';
import {
  generateDraftId,
  loadActiveSession,
  loadDrafts,
  persistDrafts,
  saveActiveSession,
} from './lib/storage';
import { recalcValidationCounts } from './lib/formatters';
import { HomeView } from './components/HomeView';
import { OriginalRequestView } from './components/OriginalRequestView';
import { RequirementsView } from './components/RequirementsView';
import { AmbiguitiesView } from './components/AmbiguitiesView';
import { QuestionsView } from './components/QuestionsView';
import { ProjectBriefView } from './components/ProjectBriefView';
import { DeliverablesView } from './components/DeliverablesView';
import { DraftsView } from './components/DraftsView';
import { ECOMMERCE_DEMO_ANALYSIS, ECOMMERCE_DEMO_REQUEST } from './lib/demoData';
import { Sparkles } from 'lucide-react';
import { confirmClarificationAnswer, withdrawClarificationAnswer } from './lib/propagation';

interface NavItem {
  id: WorkspaceSection;
  label: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  group: 'start' | 'clarify' | 'output' | 'library';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'New Analysis', icon: PlusCircle, group: 'start' },
  { id: 'original', label: 'Original Request', icon: FileText, group: 'start' },
  { id: 'requirements', label: 'Requirement Analysis', icon: ListChecks, group: 'clarify' },
  { id: 'ambiguities', label: 'Ambiguity Detection', icon: AlertCircle, group: 'clarify' },
  { id: 'questions', label: 'Clarification Questions', icon: HelpCircle, group: 'clarify' },
  { id: 'brief', label: 'Project Brief', icon: FileCheck2, group: 'output' },
  { id: 'deliverables', label: 'Deliverables Checklist', icon: CheckSquare, group: 'output' },
  { id: 'drafts', label: 'Saved Drafts', icon: FolderOpen, group: 'library' },
];

const NAV_GROUPS: Array<{ id: NavItem['group']; label: string }> = [
  { id: 'start', label: 'Source' },
  { id: 'clarify', label: 'Review & Clarify' },
  { id: 'output', label: 'Specification' },
  { id: 'library', label: 'Library' },
];

function BrandMark() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="br-mark-bg" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="55%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8.5" fill="url(#br-mark-bg)" />
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="7.75"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1"
      />
      <path d="M8.5 9.5H18" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M8.5 14.5H23.5" stroke="#E0E7FF" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.9" />
      <path d="M8.5 19.5H14.5" stroke="#C7D2FE" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.78" />
      <path
        d="M17.5 21.2L20 23.7L24.8 18.2"
        stroke="#99F6E4"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function App() {
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);
  const [minInputChars, setMinInputChars] = useState(20);
  const [maxInputChars, setMaxInputChars] = useState(30000);

  const [drafts, setDrafts] = useState<DraftRecord[]>([]);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);

  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [originalRequest, setOriginalRequest] = useState('');
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguagePreference>('auto');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [analysisError, setAnalysisError] = useState<ApiErrorResponse | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const navButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const saveFeedbackTimerRef = useRef<number | null>(null);
  const hydratedRef = useRef(false);

  // Hydrate drafts and active session from Browser Local Storage
  useEffect(() => {
    const loadedDrafts = loadDrafts();
    setDrafts(loadedDrafts.data);
    if (loadedDrafts.error) {
      setStorageNotice(loadedDrafts.error);
    }

    const session = loadActiveSession();
    if (session) {
      setActiveDraftId(session.activeDraftId);
      setDraftTitle(session.draftTitle);
      setOriginalRequest(session.originalRequest);
      setOutputLanguage(session.outputLanguagePreference ?? 'auto');
      setAnalysis(session.analysis);
      setHasUnsavedChanges(session.hasUnsavedChanges);
    }

    hydratedRef.current = true;
  }, []);

  // Check backend Gemini configuration status (never fetches or exposes the API key)
  useEffect(() => {
    let active = true;
    fetchApiStatus()
      .then((status) => {
        if (!active) return;
        setApiConfigured(status.configured);
        setMinInputChars(status.minInputChars);
        setMaxInputChars(status.maxInputChars);
      })
      .catch(() => {
        if (!active) return;
        setApiConfigured(null);
      });
    return () => {
      active = false;
    };
  }, []);

  // Automatically preserve active workspace edits across refresh
  useEffect(() => {
    if (!hydratedRef.current) return;
    saveActiveSession({
      activeDraftId,
      draftTitle,
      originalRequest,
      outputLanguagePreference: outputLanguage,
      analysis,
      hasUnsavedChanges,
    });
  }, [activeDraftId, draftTitle, originalRequest, outputLanguage, analysis, hasUnsavedChanges]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  // Cleanup pending timers / abort controllers
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (saveFeedbackTimerRef.current !== null) {
        window.clearTimeout(saveFeedbackTimerRef.current);
      }
    };
  }, []);

  function flashSaveFeedback(message: string) {
    setSaveFeedback(message);
    if (saveFeedbackTimerRef.current !== null) {
      window.clearTimeout(saveFeedbackTimerRef.current);
    }
    saveFeedbackTimerRef.current = window.setTimeout(() => {
      setSaveFeedback(null);
    }, 2600);
  }

  function navigateTo(section: WorkspaceSection) {
    setActiveSection(section);
    setMobileMenuOpen(false);
  }

  function handleExploreDemo() {
    setIsDemoMode(true);
    setOriginalRequest(ECOMMERCE_DEMO_REQUEST);
    const demoClone: AnalysisResult = JSON.parse(JSON.stringify(ECOMMERCE_DEMO_ANALYSIS));
    demoClone.baseline = {
      requirements: JSON.parse(JSON.stringify(ECOMMERCE_DEMO_ANALYSIS.requirements)),
      projectBrief: JSON.parse(JSON.stringify(ECOMMERCE_DEMO_ANALYSIS.projectBrief)),
      deliverablesChecklist: JSON.parse(JSON.stringify(ECOMMERCE_DEMO_ANALYSIS.deliverablesChecklist ?? [])),
    };
    setAnalysis(demoClone);
    setDraftTitle(ECOMMERCE_DEMO_ANALYSIS.suggestedTitle);
    setHasUnsavedChanges(false);
    setAnalysisError(null);
    setActiveSection('original');
    flashSaveFeedback('Demo Mode loaded');
  }

  function handleExitDemoMode() {
    setIsDemoMode(false);
    setOriginalRequest('');
    setAnalysis(null);
    setDraftTitle('');
    setHasUnsavedChanges(false);
    setAnalysisError(null);
    setActiveSection('home');
  }

  function handleNavKeyDown(index: number, event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = (index + 1) % NAV_ITEMS.length;
      navButtonRefs.current[next]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = (index - 1 + NAV_ITEMS.length) % NAV_ITEMS.length;
      navButtonRefs.current[prev]?.focus();
    }
  }

  async function handleAnalyze() {
    if (isAnalyzing) return;
    const trimmed = originalRequest.trim();

    if (trimmed.length < minInputChars) {
      setAnalysisError({
        error: `Please enter at least ${minInputChars} characters describing the client request.`,
        code: 'INPUT_TOO_SHORT',
        retryable: false,
      });
      return;
    }

    if (trimmed.length > maxInputChars) {
      setAnalysisError({
        error: `Client request exceeds the ${maxInputChars.toLocaleString()} character limit.`,
        code: 'INPUT_TOO_LONG',
        retryable: false,
      });
      return;
    }

    setAnalysisError(null);
    setIsAnalyzing(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      setIsDemoMode(false);
      const result = await runRequestAnalysis(trimmed, controller.signal, outputLanguage);
      setAnalysis(result);
      setActiveDraftId(null);
      setDraftTitle(result.suggestedTitle);
      setHasUnsavedChanges(true);
      setActiveSection('requirements');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setAnalysisError(null);
      } else if (error instanceof AnalysisApiError) {
        setAnalysisError({
          error: error.message,
          code: error.code,
          retryable: error.retryable,
          details: error.details,
        });
      } else {
        setAnalysisError({
          error: 'An unexpected error occurred while analysing the request.',
          code: 'SERVER_ERROR',
          retryable: true,
          details: 'No results were fabricated. Please try again.',
        });
      }
    } finally {
      setIsAnalyzing(false);
      abortControllerRef.current = null;
    }
  }

  function handleCancelAnalysis() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsAnalyzing(false);
  }

  function handleClearRequest() {
    setOriginalRequest('');
    setAnalysisError(null);
  }

  function updateAnalysis(updater: (prev: AnalysisResult) => AnalysisResult) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      return {
        ...next,
        validationSummary: recalcValidationCounts(next),
      };
    });
    setHasUnsavedChanges(true);
  }

  function handleUpdateRequirements(items: RequirementItem[]) {
    updateAnalysis((prev) => ({ ...prev, requirements: items }));
  }

  function handleUpdateAmbiguities(items: AmbiguityItem[]) {
    updateAnalysis((prev) => ({ ...prev, ambiguities: items }));
  }

  function handleUpdateQuestions(items: ClarificationQuestion[]) {
    updateAnalysis((prev) => ({ ...prev, clarificationQuestions: items }));
  }

  function handleConfirmAnswer(questionId: string, answer: string) {
    updateAnalysis((prev) => confirmClarificationAnswer(prev, questionId, answer));
  }

  function handleWithdrawAnswer(questionId: string) {
    updateAnalysis((prev) => withdrawClarificationAnswer(prev, questionId));
  }

  function handleUpdateBrief(brief: ProjectBrief) {
    updateAnalysis((prev) => ({ ...prev, projectBrief: brief }));
  }

  function handleUpdateDeliverables(items: DeliverableChecklistItem[]) {
    updateAnalysis((prev) => ({ ...prev, deliverablesChecklist: items }));
  }

  function handleSaveDraft() {
    if (!analysis || isDemoMode) return;
    const now = new Date().toISOString();
    const resolvedTitle = draftTitle.trim() || analysis.suggestedTitle || 'Untitled Project Brief';

    let nextDrafts: DraftRecord[];
    let nextId = activeDraftId;

    if (activeDraftId && drafts.some((d) => d.id === activeDraftId)) {
      nextDrafts = drafts.map((draft) =>
        draft.id === activeDraftId
          ? {
              ...draft,
              title: resolvedTitle,
              originalRequest,
              analysis,
              outputLanguagePreference: outputLanguage,
              updatedAt: now,
            }
          : draft
      );
    } else {
      nextId = generateDraftId();
      const newDraft: DraftRecord = {
        id: nextId,
        title: resolvedTitle,
        originalRequest,
        analysis,
        outputLanguagePreference: outputLanguage,
        createdAt: now,
        updatedAt: now,
      };
      nextDrafts = [newDraft, ...drafts];
    }

    nextDrafts.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    const result = persistDrafts(nextDrafts);
    if (!result.ok) {
      setStorageNotice(result.error ?? 'Could not save draft.');
      flashSaveFeedback('Save failed');
      return;
    }

    setStorageNotice(null);
    setDrafts(nextDrafts);
    setActiveDraftId(nextId);
    setDraftTitle(resolvedTitle);
    setHasUnsavedChanges(false);
    flashSaveFeedback('Draft saved');
  }

  function handleOpenDraft(draft: DraftRecord) {
    setIsDemoMode(false);
    setActiveDraftId(draft.id);
    setDraftTitle(draft.title);
    setOriginalRequest(draft.originalRequest);
    setOutputLanguage(
      draft.outputLanguagePreference ?? draft.analysis.requestedOutputLanguage ?? 'auto'
    );
    setAnalysis(draft.analysis);
    setHasUnsavedChanges(false);
    setAnalysisError(null);
    navigateTo('requirements');
  }

  function handleRenameDraft(id: string, title: string) {
    const now = new Date().toISOString();
    const nextDrafts = drafts.map((d) =>
      d.id === id ? { ...d, title, updatedAt: now } : d
    );
    const result = persistDrafts(nextDrafts);
    if (!result.ok) {
      setStorageNotice(result.error ?? 'Could not update draft name.');
      return;
    }
    setStorageNotice(null);
    setDrafts(nextDrafts);
    if (activeDraftId === id) {
      setDraftTitle(title);
    }
  }

  function handleDeleteDraft(id: string) {
    const nextDrafts = drafts.filter((d) => d.id !== id);
    const result = persistDrafts(nextDrafts);
    if (!result.ok) {
      setStorageNotice(result.error ?? 'Could not delete draft.');
      return;
    }
    setStorageNotice(null);
    setDrafts(nextDrafts);
    if (activeDraftId === id) {
      setActiveDraftId(null);
      setHasUnsavedChanges(Boolean(analysis));
    }
  }

  function renderNavCount(id: WorkspaceSection): string | null {
    if (id === 'drafts') {
      return drafts.length > 0 ? String(drafts.length) : null;
    }
    if (!analysis) return null;
    if (id === 'requirements') return String(analysis.requirements.length);
    if (id === 'ambiguities') return String(analysis.ambiguities.length);
    if (id === 'questions') {
      const open = analysis.clarificationQuestions.filter((q) => !q.resolved).length;
      return String(open);
    }
    if (id === 'deliverables') return String(analysis.deliverablesChecklist.length);
    return null;
  }

  const currentNavItem = NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];
  const currentGroupLabel =
    NAV_GROUPS.find((g) => g.id === currentNavItem.group)?.label ?? 'Source';

  const sidebarContent = (
    <div className="on-dark flex flex-col h-full bg-[#0b1120] text-slate-200 select-none">
      <div className="h-15 px-5 flex items-center justify-between border-b border-white/[0.08] shrink-0">
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="inline-flex items-center gap-2.5 text-[17.5px] font-bold tracking-[-0.025em] text-white whitespace-nowrap shrink-0 rounded-lg transition-opacity hover:opacity-90"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <BrandMark />
          <span>BriefReady</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Workspace sections" className="flex-1 overflow-y-auto px-3 py-5 space-y-6 overscroll-contain" style={{ WebkitOverflowScrolling: 'touch' }}>
        {NAV_GROUPS.map((group) => {
          const groupItems = NAV_ITEMS.filter((item) => item.group === group.id);
          return (
            <div key={group.id} className="space-y-1">
              <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-[0.04em] text-slate-400/90">
                {group.label}
              </p>
              {groupItems.map((item) => {
                const idx = NAV_ITEMS.findIndex((nav) => nav.id === item.id);
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                const count = renderNavCount(item.id);

                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      navButtonRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    onKeyDown={(e) => handleNavKeyDown(idx, e)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-[13.5px] rounded-lg transition-all duration-150 text-left whitespace-nowrap ${
                      isActive
                        ? 'bg-gradient-to-r from-indigo-500/22 via-indigo-500/14 to-teal-500/12 text-white font-semibold shadow-[inset_0_0_0_1px_rgba(165,180,252,0.28)]'
                        : 'text-slate-300/85 hover:text-white hover:bg-white/[0.06] font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive ? 'text-teal-300' : 'text-slate-400'
                        }`}
                        aria-hidden={true}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {count !== null && (
                      <span
                        className={`text-xs font-mono tabular-nums shrink-0 ${
                          isActive ? 'text-teal-200 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-white/[0.08] bg-[#080d19]/75 shrink-0 space-y-2.5">
        {analysis && draftTitle.trim() && (
          <button
            type="button"
            onClick={() => navigateTo('brief')}
            className="w-full text-left rounded-lg px-3 py-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition-colors"
          >
            <p className="text-[11px] font-medium text-teal-300/90">Active workspace</p>
            <p className="text-xs font-semibold text-white truncate mt-0.5">{draftTitle}</p>
          </button>
        )}
        <div className="flex items-start gap-2.5 text-[11.5px] text-slate-400 leading-relaxed px-1">
          <HardDrive className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
          <p>Saved locally in this browser. Not synced across devices.</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f5f6fa] text-slate-900">
      <Analytics />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-indigo-700 focus:text-white focus:text-sm focus:font-medium"
      >
        Skip to main content
      </a>

      {/* Deep Navy Architectural Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-68 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[#0b1120] border-r border-slate-900 overscroll-contain" style={{ WebkitOverflowScrolling: 'touch' }}>
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="relative z-50 w-72 max-w-[85vw] bg-[#0b1120] h-full border-r border-white/10 shadow-2xl"
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-15 bg-white border-b border-slate-200/90 px-3.5 sm:px-4 md:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 shrink-0 transition-colors"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 font-medium whitespace-nowrap shrink-0">
                {currentGroupLabel}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-slate-300 shrink-0">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {currentNavItem.label}
              </span>
              {analysis && draftTitle.trim() && activeSection !== 'home' && activeSection !== 'drafts' && (
                <>
                  <span aria-hidden="true" className="hidden md:inline text-slate-300 shrink-0">·</span>
                  <span className="hidden md:inline text-slate-500 truncate max-w-[260px] lg:max-w-[380px]">
                    {draftTitle}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isDemoMode ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold whitespace-nowrap shadow-sm">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                <span>DEMO MODE</span>
                <span className="hidden sm:inline font-normal text-indigo-700/90">
                  (Preloaded example)
                </span>
                <button
                  type="button"
                  onClick={handleExitDemoMode}
                  className="ml-1.5 text-xs text-indigo-900 hover:text-red-700 underline underline-offset-2 font-medium"
                >
                  Exit
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleExploreDemo}
                title="Explore Demo Mode (Instant Preview)"
                aria-label="Explore Demo Mode"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-r from-indigo-600 to-teal-600 hover:from-indigo-700 hover:to-teal-700 text-white text-xs font-semibold shadow-2xs transition-all whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 text-teal-200 shrink-0" aria-hidden="true" />
                <span>Demo</span>
              </button>
            )}
            {saveFeedback && (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                <span>{saveFeedback}</span>
              </span>
            )}
            {!saveFeedback && analysis && hasUnsavedChanges && (
              <span className="hidden sm:inline text-xs font-medium text-amber-800 whitespace-nowrap">
                Unsaved edits
              </span>
            )}
            {!saveFeedback && analysis && !hasUnsavedChanges && activeDraftId && !isDemoMode && (
              <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
                Saved locally
              </span>
            )}
            {analysis && !isDemoMode && (
              <button
                type="button"
                onClick={handleSaveDraft}
                className="btn-secondary inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500" aria-hidden="true" />
                <span className="hidden sm:inline">{activeDraftId ? 'Update draft' : 'Save draft'}</span>
                <span className="sm:hidden">{activeDraftId ? 'Update' : 'Save'}</span>
              </button>
            )}
          </div>
        </header>

        <main id="main-content" className="flex-1 min-w-0">
          {activeSection === 'home' && (
            <HomeView
              requestText={originalRequest}
              onChangeRequestText={setOriginalRequest}
              outputLanguage={outputLanguage}
              onChangeOutputLanguage={setOutputLanguage}
              onAnalyze={handleAnalyze}
              onCancel={handleCancelAnalysis}
              onClearRequest={handleClearRequest}
              isAnalyzing={isAnalyzing}
              error={analysisError}
              apiConfigured={apiConfigured}
              minInputChars={minInputChars}
              maxInputChars={maxInputChars}
              hasExistingAnalysis={Boolean(analysis)}
              isDemoMode={isDemoMode}
              onOpenResults={() => navigateTo('requirements')}
              onExploreDemo={handleExploreDemo}
              analysis={analysis}
            />
          )}

          {activeSection === 'original' && (
            <OriginalRequestView
              requestText={originalRequest}
              analysis={analysis}
              onGoToHome={() => navigateTo('home')}
              onGoToRequirements={() => navigateTo('requirements')}
            />
          )}

          {activeSection === 'requirements' && (
            <RequirementsView
              title={draftTitle}
              analysis={analysis}
              onUpdateRequirements={handleUpdateRequirements}
              onGoToHome={() => navigateTo('home')}
            />
          )}

          {activeSection === 'ambiguities' && (
            <AmbiguitiesView
              title={draftTitle}
              analysis={analysis}
              onUpdateAmbiguities={handleUpdateAmbiguities}
              onGoToHome={() => navigateTo('home')}
            />
          )}

          {activeSection === 'questions' && (
            <QuestionsView
              title={draftTitle}
              analysis={analysis}
              onUpdateQuestions={handleUpdateQuestions}
              onConfirmAnswer={handleConfirmAnswer}
              onWithdrawAnswer={handleWithdrawAnswer}
              onGoToHome={() => navigateTo('home')}
            />
          )}

          {activeSection === 'brief' && (
            <ProjectBriefView
              title={draftTitle}
              originalRequest={originalRequest}
              onChangeTitle={(next) => {
                setDraftTitle(next);
                setHasUnsavedChanges(true);
              }}
              analysis={analysis}
              onUpdateBrief={handleUpdateBrief}
              onGoToHome={() => navigateTo('home')}
            />
          )}

          {activeSection === 'deliverables' && (
            <DeliverablesView
              title={draftTitle}
              analysis={analysis}
              onUpdateDeliverables={handleUpdateDeliverables}
              onGoToHome={() => navigateTo('home')}
            />
          )}

          {activeSection === 'drafts' && (
            <DraftsView
              drafts={drafts}
              activeDraftId={activeDraftId}
              storageNotice={storageNotice}
              canSaveCurrent={Boolean(analysis)}
              onSaveCurrentDraft={handleSaveDraft}
              onOpenDraft={handleOpenDraft}
              onRenameDraft={handleRenameDraft}
              onDeleteDraft={handleDeleteDraft}
              onGoToHome={() => navigateTo('home')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
