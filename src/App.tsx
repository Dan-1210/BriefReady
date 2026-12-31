import { useEffect, useRef, useState, type ComponentType, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckSquare,
  FileCheck2,
  FileText,
  FolderOpen,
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

interface NavItem {
  id: WorkspaceSection;
  label: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'New Analysis', icon: PlusCircle },
  { id: 'original', label: 'Original Request', icon: FileText },
  { id: 'requirements', label: 'Requirement Analysis', icon: ListChecks },
  { id: 'ambiguities', label: 'Ambiguity Detection', icon: AlertCircle },
  { id: 'questions', label: 'Clarification Questions', icon: HelpCircle },
  { id: 'brief', label: 'Project Brief', icon: FileCheck2 },
  { id: 'deliverables', label: 'Deliverables Checklist', icon: CheckSquare },
  { id: 'drafts', label: 'Saved Drafts', icon: FolderOpen },
];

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
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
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
      analysis,
      hasUnsavedChanges,
    });
  }, [activeDraftId, draftTitle, originalRequest, analysis, hasUnsavedChanges]);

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
      const result = await runRequestAnalysis(trimmed, controller.signal);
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

  function handleUpdateBrief(brief: ProjectBrief) {
    updateAnalysis((prev) => ({ ...prev, projectBrief: brief }));
  }

  function handleUpdateDeliverables(items: DeliverableChecklistItem[]) {
    updateAnalysis((prev) => ({ ...prev, deliverablesChecklist: items }));
  }

  function handleSaveDraft() {
    if (!analysis) return;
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
    setActiveDraftId(draft.id);
    setDraftTitle(draft.title);
    setOriginalRequest(draft.originalRequest);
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

  const currentNavLabel =
    NAV_ITEMS.find((item) => item.id === activeSection)?.label ?? 'New Analysis';

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="font-semibold text-[17px] tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          BriefReady
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Workspace sections" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item, idx) => {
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
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm rounded-md transition-colors text-left whitespace-nowrap ${
                isActive
                  ? 'bg-blue-50 text-blue-800 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-blue-700' : 'text-slate-400'
                  }`}
                  aria-hidden={true}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {count !== null && (
                <span
                  className={`text-xs tabular-nums shrink-0 ${
                    isActive ? 'text-blue-700' : 'text-slate-500'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-slate-200 text-xs text-slate-500 leading-relaxed shrink-0">
        Drafts stay in this browser (Local Storage) and are not synced across devices.
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-md focus:bg-blue-700 focus:text-white focus:text-sm focus:font-medium"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white border-r border-slate-200">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="relative z-50 w-72 max-w-[85vw] bg-white h-full border-r border-slate-200"
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-900 whitespace-nowrap shrink-0">
                {currentNavLabel}
              </span>
              {analysis && draftTitle.trim() && activeSection !== 'home' && activeSection !== 'drafts' && (
                <>
                  <span aria-hidden="true" className="text-slate-300">/</span>
                  <span className="text-slate-600 truncate max-w-[200px] sm:max-w-[320px]">
                    {draftTitle}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {saveFeedback && (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{saveFeedback}</span>
              </span>
            )}
            {!saveFeedback && analysis && hasUnsavedChanges && (
              <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
                Unsaved edits
              </span>
            )}
            {analysis && (
              <button
                type="button"
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{activeDraftId ? 'Update draft' : 'Save draft'}</span>
              </button>
            )}
          </div>
        </header>

        <main id="main-content" className="flex-1 min-w-0">
          {activeSection === 'home' && (
            <HomeView
              requestText={originalRequest}
              onChangeRequestText={setOriginalRequest}
              onAnalyze={handleAnalyze}
              onCancel={handleCancelAnalysis}
              onClearRequest={handleClearRequest}
              isAnalyzing={isAnalyzing}
              error={analysisError}
              apiConfigured={apiConfigured}
              minInputChars={minInputChars}
              maxInputChars={maxInputChars}
              hasExistingAnalysis={Boolean(analysis)}
              onOpenResults={() => navigateTo('requirements')}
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
              onGoToHome={() => navigateTo('home')}
            />
          )}

          {activeSection === 'brief' && (
            <ProjectBriefView
              title={draftTitle}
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
