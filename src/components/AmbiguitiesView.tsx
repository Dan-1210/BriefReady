import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Edit2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { AmbiguityItem, AnalysisResult } from '../types';
import { formatAmbiguitiesText } from '../lib/formatters';
import { decodeHtmlEntities } from '../lib/text';
import { CopyButton } from './CopyButton';

interface AmbiguitiesViewProps {
  title: string;
  analysis: AnalysisResult | null;
  onUpdateAmbiguities: (items: AmbiguityItem[]) => void;
  onGoToHome: () => void;
}

export function AmbiguitiesView({
  title,
  analysis,
  onUpdateAmbiguities,
  onGoToHome,
}: AmbiguitiesViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftEdit, setDraftEdit] = useState<AmbiguityItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [newItem, setNewItem] = useState({
    phrase: '',
    whyAmbiguous: '',
    clarificationNeeded: '',
  });

  if (!analysis) {
    return (
      <div className="max-w-4xl mx-auto px-5 py-12 md:px-10 space-y-5">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900">
          Ambiguity Detection
        </h1>
        <div className="surface-card p-10 md:p-12 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center">
            <AlertCircle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">No ambiguities analysed yet</h2>
            <p className="text-sm text-slate-600 max-w-md leading-relaxed">
              Run an analysis first to surface vague expressions and ambiguous statements that put project scope at risk.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToHome}
            className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold"
          >
            <span>Go to New Analysis</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  const ambiguities = analysis.ambiguities;
  const verifiedCount = ambiguities.filter((a) => a.evidenceVerified).length;

  function saveEdit() {
    if (!draftEdit || !draftEdit.phrase.trim()) return;
    onUpdateAmbiguities(
      ambiguities.map((item) =>
        item.id === draftEdit.id
          ? {
              ...draftEdit,
              phrase: draftEdit.phrase.trim(),
              whyAmbiguous: draftEdit.whyAmbiguous.trim(),
              clarificationNeeded: draftEdit.clarificationNeeded.trim(),
            }
          : item
      )
    );
    setEditingId(null);
    setDraftEdit(null);
  }

  function handleAdd() {
    if (!newItem.phrase.trim() || !newItem.whyAmbiguous.trim()) return;
    const item: AmbiguityItem = {
      id: `amb-${Date.now()}`,
      phrase: newItem.phrase.trim(),
      whyAmbiguous: newItem.whyAmbiguous.trim(),
      clarificationNeeded:
        newItem.clarificationNeeded.trim() ||
        'Confirm measurable criteria or concrete examples with the client.',
      evidenceVerified: false,
      needsReview: true,
      reviewReason: 'Added manually.',
    };
    onUpdateAmbiguities([...ambiguities, item]);
    setNewItem({ phrase: '', whyAmbiguous: '', clarificationNeeded: '' });
    setAddingNew(false);
  }

  function handleDelete(id: string) {
    onUpdateAmbiguities(ambiguities.filter((item) => item.id !== id));
    setConfirmDeleteId(null);
  }

  return (
    <div className="max-w-6xl mx-auto px-5 py-8 md:px-10 md:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/90 pb-5">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-slate-900">
            Ambiguity Detection
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
            <span className="font-semibold text-slate-800">
              {ambiguities.length} flagged {ambiguities.length === 1 ? 'phrase' : 'phrases'}
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{verifiedCount} matched verbatim in request</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyButton text={formatAmbiguitiesText(title, ambiguities)} label="Copy list" />
          <button
            type="button"
            onClick={() => setAddingNew(true)}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add phrase</span>
          </button>
        </div>
      </div>

      {addingNew && (
        <div className="surface-card border-indigo-200 p-5 md:p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Add ambiguous phrase</h2>
          <div>
            <label htmlFor="amb-new-phrase" className="block text-xs font-medium text-slate-700 mb-1">
              Original phrase
            </label>
            <input
              id="amb-new-phrase"
              type="text"
              value={newItem.phrase}
              onChange={(e) => setNewItem({ ...newItem, phrase: e.target.value })}
              placeholder='e.g., "make it fast and modern"'
              className="input-field w-full px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label htmlFor="amb-new-why" className="block text-xs font-medium text-slate-700 mb-1">
                Why it is ambiguous
              </label>
              <textarea
                id="amb-new-why"
                rows={2}
                value={newItem.whyAmbiguous}
                onChange={(e) => setNewItem({ ...newItem, whyAmbiguous: e.target.value })}
                className="input-field w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="amb-new-clarify" className="block text-xs font-medium text-slate-700 mb-1">
                Clarification needed
              </label>
              <textarea
                id="amb-new-clarify"
                rows={2}
                value={newItem.clarificationNeeded}
                onChange={(e) => setNewItem({ ...newItem, clarificationNeeded: e.target.value })}
                className="input-field w-full px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleAdd}
              disabled={!newItem.phrase.trim() || !newItem.whyAmbiguous.trim()}
              className="btn-primary px-4 py-2 text-sm font-medium"
            >
              Add phrase
            </button>
            <button
              type="button"
              onClick={() => setAddingNew(false)}
              className="btn-secondary px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {ambiguities.length === 0 ? (
        <div className="surface-card p-10 text-sm text-slate-600 text-center">
          No vague terms or ambiguous expressions were flagged in this request. You can still add phrases manually if needed.
        </div>
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="hidden lg:grid lg:grid-cols-[1.1fr_auto_1.2fr_1.3fr_auto] gap-5 px-7 py-3 bg-[#0f172a]/[0.03] border-b border-slate-200/90 text-xs font-semibold text-slate-600 items-center">
            <div>Original statement</div>
            <div className="w-4" aria-hidden="true" />
            <div>Identified issue</div>
            <div>Required clarification</div>
            <div className="w-18 text-right">Actions</div>
          </div>

          <div className="divide-y divide-slate-200/90">
            {ambiguities.map((item) => {
              const isEditing = editingId === item.id && draftEdit;
              if (isEditing && draftEdit) {
                return (
                  <div key={item.id} className="p-5 md:p-7 bg-slate-50/80 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor={`amb-edit-phrase-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                          Original phrase
                        </label>
                        <input
                          id={`amb-edit-phrase-${item.id}`}
                          type="text"
                          value={draftEdit.phrase}
                          onChange={(e) => setDraftEdit({ ...draftEdit, phrase: e.target.value })}
                          className="input-field w-full px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor={`amb-edit-why-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                          Why it is ambiguous
                        </label>
                        <textarea
                          id={`amb-edit-why-${item.id}`}
                          rows={2}
                          value={draftEdit.whyAmbiguous}
                          onChange={(e) =>
                            setDraftEdit({ ...draftEdit, whyAmbiguous: e.target.value })
                          }
                          className="input-field w-full px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor={`amb-edit-clarify-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                          Clarification needed
                        </label>
                        <textarea
                          id={`amb-edit-clarify-${item.id}`}
                          rows={2}
                          value={draftEdit.clarificationNeeded}
                          onChange={(e) =>
                            setDraftEdit({ ...draftEdit, clarificationNeeded: e.target.value })
                          }
                          className="input-field w-full px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={saveEdit}
                        className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setDraftEdit(null);
                        }}
                        className="btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={item.id}
                  className="p-5 md:px-7 md:py-6 grid grid-cols-1 lg:grid-cols-[1.1fr_auto_1.2fr_1.3fr_auto] gap-4 lg:gap-5 items-start hover:bg-slate-50/50 transition-colors"
                >
                  {/* Stage 1: Raw Statement */}
                  <div className="space-y-2">
                    <span className="lg:hidden block text-xs font-semibold text-slate-500">
                      Original statement
                    </span>
                    <div className="rounded-lg bg-violet-50/75 border border-violet-200/75 px-3.5 py-2.5">
                      <p className="text-sm font-semibold text-violet-950 leading-snug">
                        &ldquo;{decodeHtmlEntities(item.phrase)}&rdquo;
                      </p>
                    </div>
                    <p className="text-xs px-0.5">
                      {item.evidenceVerified ? (
                        <span className="inline-flex items-center gap-1 text-teal-800 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                          <span>Matched in request</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                          <span>Verify in source</span>
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Directional flow cue on desktop */}
                  <div className="hidden lg:flex items-center justify-center pt-3 text-slate-300" aria-hidden="true">
                    <ArrowRight className="w-4 h-4" />
                  </div>

                  {/* Stage 2: Identified Issue */}
                  <div className="space-y-1">
                    <span className="lg:hidden block text-xs font-semibold text-slate-500">
                      Identified issue
                    </span>
                    <p className="text-sm text-slate-700 leading-relaxed">{item.whyAmbiguous}</p>
                  </div>

                  {/* Stage 3: Clarification Needed */}
                  <div className="space-y-1">
                    <span className="lg:hidden block text-xs font-semibold text-slate-500">
                      Required clarification
                    </span>
                    <p className="text-sm font-medium text-slate-900 leading-relaxed">
                      {item.clarificationNeeded}
                    </p>
                  </div>

                  <div className="flex lg:justify-end items-center gap-1 lg:w-18">
                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="px-2 py-1 text-xs font-medium rounded-lg bg-red-700 text-white hover:bg-red-800 transition-colors"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="btn-secondary px-2 py-1 text-xs font-medium"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setDraftEdit({ ...item });
                            setConfirmDeleteId(null);
                          }}
                          aria-label={`Edit ${item.phrase}`}
                          className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <Edit2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`Delete ${item.phrase}`}
                          className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
