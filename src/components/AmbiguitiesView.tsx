import { useState } from 'react';
import { AlertTriangle, ArrowRight, Check, Edit2, Plus, Trash2, X } from 'lucide-react';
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
      <div className="max-w-4xl mx-auto px-6 py-12 md:px-10 space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900">Ambiguity Detection</h1>
        <div className="rounded-lg border border-slate-200 bg-white p-8 space-y-4">
          <p className="text-sm text-slate-600">
            Run an analysis first to detect vague expressions and ambiguous statements in the client request.
          </p>
          <button
            type="button"
            onClick={onGoToHome}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800 transition-colors"
          >
            <span>Go to New Analysis</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  const ambiguities = analysis.ambiguities;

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
    <div className="max-w-5xl mx-auto px-6 py-8 md:px-10 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Ambiguity Detection
          </h1>
          <p className="text-sm text-slate-600">
            Contextually identified vague terms and unmeasurable phrases that introduce scope risk if left undefined.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <CopyButton text={formatAmbiguitiesText(title, ambiguities)} label="Copy list" />
          <button
            type="button"
            onClick={() => setAddingNew(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add phrase</span>
          </button>
        </div>
      </div>

      {addingNew && (
        <div className="rounded-lg border border-blue-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Add ambiguous phrase</h2>
          <div>
            <label htmlFor="amb-new-phrase" className="block text-xs font-medium text-slate-700 mb-1">Original phrase</label>
            <input
              id="amb-new-phrase"
              type="text"
              value={newItem.phrase}
              onChange={(e) => setNewItem({ ...newItem, phrase: e.target.value })}
              placeholder='e.g., "make it fast and modern"'
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="amb-new-why" className="block text-xs font-medium text-slate-700 mb-1">Why it is ambiguous</label>
            <textarea
              id="amb-new-why"
              rows={2}
              value={newItem.whyAmbiguous}
              onChange={(e) => setNewItem({ ...newItem, whyAmbiguous: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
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
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAdd}
              disabled={!newItem.phrase.trim() || !newItem.whyAmbiguous.trim()}
              className="px-3.5 py-1.5 text-sm font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50"
            >
              Add phrase
            </button>
            <button
              type="button"
              onClick={() => setAddingNew(false)}
              className="px-3.5 py-1.5 text-sm font-medium rounded-md border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {ambiguities.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-sm text-slate-600">
          No vague terms or ambiguous expressions were flagged in this request. You can still add phrases manually if needed.
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="hidden md:grid md:grid-cols-12 gap-4 px-5 py-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
            <div className="col-span-3">Original phrase</div>
            <div className="col-span-4">Why it is ambiguous</div>
            <div className="col-span-4">Clarification needed</div>
            <div className="col-span-1 text-right">Actions</div>
          </div>

          <div className="divide-y divide-slate-200">
            {ambiguities.map((item) => {
              const isEditing = editingId === item.id && draftEdit;
              if (isEditing && draftEdit) {
                return (
                  <div key={item.id} className="p-5 bg-slate-50/70 space-y-3">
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
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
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
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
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
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={saveEdit}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800"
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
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
                  className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start hover:bg-slate-50/50 transition-colors"
                >
                  <div className="md:col-span-3 space-y-1">
                    <p className="text-sm font-semibold text-slate-900">
                      <q>{decodeHtmlEntities(item.phrase)}</q>
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.evidenceVerified ? (
                        'Matched in request'
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-800">
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Verify in source</span>
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="md:col-span-4 space-y-1">
                    <span className="md:hidden block text-xs font-medium text-slate-500">
                      Why it is ambiguous
                    </span>
                    <p className="text-sm text-slate-700 leading-relaxed">{item.whyAmbiguous}</p>
                  </div>

                  <div className="md:col-span-4 space-y-1">
                    <span className="md:hidden block text-xs font-medium text-slate-500">
                      Clarification needed
                    </span>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {item.clarificationNeeded}
                    </p>
                  </div>

                  <div className="md:col-span-1 flex md:justify-end items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id);
                        setDraftEdit({ ...item });
                        setConfirmDeleteId(null);
                      }}
                      aria-label={`Edit ${item.phrase}`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    {confirmDeleteId === item.id ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="px-2 py-1 text-xs font-medium rounded bg-red-700 text-white hover:bg-red-800"
                      >
                        Del
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`Delete ${item.phrase}`}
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
        </div>
      )}
    </div>
  );
}
