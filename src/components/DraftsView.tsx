import { useMemo, useState } from 'react';
import { ArrowRight, Check, Edit2, FolderOpen, Search, Trash2, X } from 'lucide-react';
import type { DraftRecord } from '../types';
import { formatRelativeDate } from '../lib/formatters';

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
    <div className="max-w-5xl mx-auto px-6 py-8 md:px-10 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Saved Drafts</h1>
          <p className="text-sm text-slate-600">
            Reopen, rename, edit, or delete previously saved analyses.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canSaveCurrent && (
            <button
              type="button"
              onClick={onSaveCurrentDraft}
              className="px-3.5 py-2 text-sm font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              Save current work
            </button>
          )}
          <button
            type="button"
            onClick={onGoToHome}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <span>New analysis</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 leading-relaxed">
        Drafts are stored in this browser using Browser Local Storage and are{' '}
        <span className="font-semibold text-slate-900">not synchronised across devices</span> or
        other browsers. Clearing site data will permanently remove saved drafts.
      </div>

      {storageNotice && (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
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
            className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      )}

      {drafts.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 space-y-4">
          <p className="text-sm text-slate-600">
            No drafts saved yet. Analyse a client project request and click &ldquo;Save draft&rdquo; to keep it in this browser.
          </p>
          <button
            type="button"
            onClick={onGoToHome}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800 transition-colors"
          >
            <span>Start a new analysis</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          No saved drafts match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200">
          {filtered.map((draft) => {
            const isActive = draft.id === activeDraftId;
            const isRenaming = renamingId === draft.id;
            const summary = draft.analysis.validationSummary;

            return (
              <div
                key={draft.id}
                className={`p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isActive ? 'bg-blue-50/40' : 'hover:bg-slate-50/50'
                }`}
              >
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
                        className="flex-1 rounded-md border border-blue-600 bg-white px-2.5 py-1 text-sm font-medium text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => commitRename(draft.id)}
                        aria-label="Save draft name"
                        className="p-1.5 rounded-md bg-blue-700 text-white hover:bg-blue-800"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingId(null)}
                        aria-label="Cancel rename"
                        className="p-1.5 rounded-md border border-slate-300 text-slate-700 hover:bg-slate-100"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <h2 className="text-base font-semibold text-slate-900 truncate">
                        {draft.title}
                      </h2>
                      {isActive && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-xs font-medium text-blue-700">Open now</span>
                        </>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
                    <span>Updated {formatRelativeDate(draft.updatedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-700">{summary.confirmedCount} Confirmed</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-700">{summary.unclearCount} Unclear</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-red-700">{summary.missingCount} Missing</span>
                    <span aria-hidden="true">·</span>
                    <span>{draft.analysis.clarificationQuestions.length} Questions</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenDraft(draft)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <FolderOpen className="w-4 h-4" aria-hidden="true" />
                    <span>{isActive ? 'Continue' : 'Open'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startRename(draft)}
                    aria-label={`Rename draft ${draft.title}`}
                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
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
                        className="px-2.5 py-1 text-xs font-medium rounded bg-red-700 text-white hover:bg-red-800"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 text-xs font-medium rounded border border-slate-300 text-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(draft.id)}
                      aria-label={`Delete draft ${draft.title}`}
                      className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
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
