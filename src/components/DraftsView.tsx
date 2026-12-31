import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Edit2,
  FileText,
  FolderOpen,
  HardDrive,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { DraftRecord } from '../types';
import { formatRelativeDate } from '../lib/formatters';
import { getLanguageDisplayLabel } from '../lib/languages';

interface DraftsViewProps {
  drafts: DraftRecord[];
  activeDraftId: string | null;
  storageNotice: string | null;
  canSaveCurrent: boolean;
  onSaveCurrentDraft: () => void;
  onOpenDraft: (draft: DraftRecord) => void;
  onRenameDraft: (id: string, title: string) => void;
  onDeleteDraft: (id: string) => void;
  onGoToHome: () => void;
}

export function DraftsView({
  drafts,
  activeDraftId,
  storageNotice,
  canSaveCurrent,
  onSaveCurrentDraft,
  onOpenDraft,
  onRenameDraft,
  onDeleteDraft,
  onGoToHome,
}: DraftsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return drafts;
    return drafts.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.originalRequest.toLowerCase().includes(q)
    );
  }, [drafts, searchQuery]);

  function startRename(draft: DraftRecord) {
    setRenamingId(draft.id);
    setRenameValue(draft.title);
    setConfirmDeleteId(null);
  }

  function commitRename(id: string) {
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    onRenameDraft(id, trimmed);
    setRenamingId(null);
    setRenameValue('');
  }

  return (
    <div className="max-w-6xl mx-auto px-5 py-8 md:px-10 md:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/90 pb-5">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-slate-900">
            Saved Drafts
          </h1>
          <p className="text-sm text-slate-600">
            Reopen, rename, edit, or delete previously saved analyses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canSaveCurrent && (
            <button
              type="button"
              onClick={onSaveCurrentDraft}
              className="btn-primary px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              Save current work
            </button>
          )}
          <button
            type="button"
            onClick={onGoToHome}
            className="btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0"
          >
            <span>New analysis</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white/80 px-4 py-3.5 text-xs text-slate-700 leading-relaxed flex items-start gap-2.5">
        <HardDrive className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          Drafts are stored in this browser using Browser Local Storage and are{' '}
          <span className="font-semibold text-slate-900">not synchronised across devices</span> or
          other browsers. Clearing site data will permanently remove saved drafts.
        </p>
      </div>

      {storageNotice && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-sm text-amber-950"
        >
          {storageNotice}
        </div>
      )}

      {drafts.length > 0 && (
        <div className="relative max-w-sm">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter saved drafts..."
            aria-label="Filter saved drafts"
            className="input-field w-full pl-9 pr-3 py-2 text-sm"
          />
        </div>
      )}

      {drafts.length === 0 ? (
        <div className="surface-card p-10 md:p-12 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
            <FolderOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">No saved drafts yet</h2>
            <p className="text-sm text-slate-600 max-w-md leading-relaxed">
              Analyse a client project request and click &ldquo;Save draft&rdquo; to keep a local copy you can reopen anytime in this browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToHome}
            className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold"
          >
            <span>Start a new analysis</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface-card p-10 text-center text-sm text-slate-600">
          No saved drafts match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="surface-card overflow-hidden divide-y divide-slate-200/90">
          {filtered.map((draft) => {
            const isActive = draft.id === activeDraftId;
            const isRenaming = renamingId === draft.id;
            const summary = draft.analysis.validationSummary;

            return (
              <div
                key={draft.id}
                className={`p-5 md:px-7 md:py-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                  isActive ? 'bg-indigo-50/45' : 'hover:bg-slate-50/55'
                }`}
              >
                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      isActive ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <FileText className="w-4 h-4" aria-hidden="true" />
                  </div>

                  <div className="space-y-1.5 flex-1 min-w-0">
                    {isRenaming ? (
                      <div className="flex items-center gap-2 max-w-md">
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(draft.id);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          autoFocus
                          aria-label="Draft title"
                          className="input-field flex-1 px-3 py-1.5 text-sm font-medium"
                        />
                        <button
                          type="button"
                          onClick={() => commitRename(draft.id)}
                          aria-label="Save draft name"
                          className="btn-primary p-2"
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingId(null)}
                          aria-label="Cancel rename"
                          className="btn-secondary p-2"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h2 className="text-[15.5px] font-semibold text-slate-900 truncate">
                          {draft.title}
                        </h2>
                        {isActive && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-xs font-semibold text-indigo-700">Open now</span>
                          </>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
                      <span>Updated {formatRelativeDate(draft.updatedAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-teal-800 font-semibold">
                        {summary.confirmedCount} Confirmed
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-800 font-semibold">
                        {summary.unclearCount} Unclear
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-red-700 font-semibold">
                        {summary.missingCount} Missing
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{draft.analysis.clarificationQuestions.length} Questions</span>
                      {draft.analysis.outputLanguage && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-indigo-700 font-medium">
                            {getLanguageDisplayLabel(draft.analysis.outputLanguage)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-12 md:pl-0">
                  <button
                    type="button"
                    onClick={() => onOpenDraft(draft)}
                    className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium whitespace-nowrap"
                  >
                    <FolderOpen className="w-4 h-4 text-slate-500" aria-hidden="true" />
                    <span>{isActive ? 'Continue' : 'Open'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startRename(draft)}
                    aria-label={`Rename draft ${draft.title}`}
                    className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    <Edit2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {confirmDeleteId === draft.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteDraft(draft.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-red-700 text-white hover:bg-red-800 transition-colors"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="btn-secondary px-2.5 py-1.5 text-xs font-medium"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(draft.id)}
                      aria-label={`Delete draft ${draft.title}`}
                      className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
