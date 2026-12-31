import { useMemo, useState } from 'react';
import { ArrowRight, Check, Edit2, Plus, Trash2, X } from 'lucide-react';
import type { AnalysisResult, DeliverableChecklistItem, DeliverableStatus } from '../types';
import { formatChecklistText } from '../lib/formatters';
import { decodeHtmlEntities } from '../lib/text';
import { CopyButton } from './CopyButton';

interface DeliverablesViewProps {
  title: string;
  analysis: AnalysisResult | null;
  onUpdateDeliverables: (items: DeliverableChecklistItem[]) => void;
  onGoToHome: () => void;
}

type ChecklistFilter = 'All' | DeliverableStatus | 'Completed';

export function DeliverablesView({
  title,
  analysis,
  onUpdateDeliverables,
  onGoToHome,
}: DeliverablesViewProps) {
  const [filter, setFilter] = useState<ChecklistFilter>('All');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftEdit, setDraftEdit] = useState<DeliverableChecklistItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [newItem, setNewItem] = useState({
    title: '',
    description: '',
    status: 'Needs Clarification' as DeliverableStatus,
    evidence: '',
  });

  const items = analysis?.deliverablesChecklist ?? [];

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filter === 'Completed') return item.completed;
      if (filter === 'Confirmed' || filter === 'Needs Clarification') {
        return item.status === filter;
      }
      return true;
    });
  }, [items, filter]);

  if (!analysis) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12 md:px-10 space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900">Deliverables Checklist</h1>
        <div className="rounded-lg border border-slate-200 bg-white p-8 space-y-4">
          <p className="text-sm text-slate-600">
            Analyse a client request first to build an evidence-based deliverables checklist.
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

  const completedCount = items.filter((i) => i.completed).length;
  const confirmedCount = items.filter((i) => i.status === 'Confirmed').length;
  const clarifyCount = items.filter((i) => i.status === 'Needs Clarification').length;

  function toggleCompleted(id: string) {
    onUpdateDeliverables(
      items.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))
    );
  }

  function saveEdit() {
    if (!draftEdit || !draftEdit.title.trim()) return;
    onUpdateDeliverables(
      items.map((item) =>
        item.id === draftEdit.id
          ? {
              ...draftEdit,
              title: draftEdit.title.trim(),
              description: draftEdit.description.trim(),
              evidence: draftEdit.evidence?.trim() || null,
            }
          : item
      )
    );
    setEditingId(null);
    setDraftEdit(null);
  }

  function handleAdd() {
    if (!newItem.title.trim()) return;
    const item: DeliverableChecklistItem = {
      id: `del-${Date.now()}`,
      title: newItem.title.trim(),
      description: newItem.description.trim() || 'To be confirmed with the client.',
      status: newItem.status,
      evidence: newItem.evidence.trim() || null,
      evidenceVerified: false,
      completed: false,
      needsReview: !newItem.evidence.trim(),
    };
    onUpdateDeliverables([...items, item]);
    setNewItem({ title: '', description: '', status: 'Needs Clarification', evidence: '' });
    setAddingNew(false);
  }

  function handleDelete(id: string) {
    onUpdateDeliverables(items.filter((item) => item.id !== id));
    setConfirmDeleteId(null);
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 md:px-10 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Deliverables Checklist
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
            <span>
              {completedCount} of {items.length} completed
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-emerald-700 font-medium">{confirmedCount} Confirmed</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-amber-700 font-medium">
              {clarifyCount} Requires clarification
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <CopyButton text={formatChecklistText(title, items)} label="Copy checklist" />
          <button
            type="button"
            onClick={() => setAddingNew(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add deliverable</span>
          </button>
        </div>
      </div>

      <div
        role="group"
        aria-label="Filter deliverables"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70"
      >
        {(
          [
            { id: 'All', label: `All (${items.length})` },
            { id: 'Confirmed', label: `Confirmed (${confirmedCount})` },
            { id: 'Needs Clarification', label: `Requires clarification (${clarifyCount})` },
            { id: 'Completed', label: `Completed (${completedCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              filter === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {addingNew && (
        <div className="rounded-lg border border-blue-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Add deliverable</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label htmlFor="del-new-title" className="block text-xs font-medium text-slate-700 mb-1">
                Deliverable name
              </label>
              <input
                id="del-new-title"
                type="text"
                value={newItem.title}
                onChange={(e) => setNewItem({ ...newItem, title: e.target.value })}
                placeholder="e.g., Responsive marketing website"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="del-new-status" className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                id="del-new-status"
                value={newItem.status}
                onChange={(e) =>
                  setNewItem({ ...newItem, status: e.target.value as DeliverableStatus })
                }
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                <option value="Confirmed">Confirmed</option>
                <option value="Needs Clarification">Requires clarification</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="del-new-desc" className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <input
              id="del-new-desc"
              type="text"
              value={newItem.description}
              onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="del-new-evidence" className="block text-xs font-medium text-slate-700 mb-1">
              Supporting quote (optional)
            </label>
            <input
              id="del-new-evidence"
              type="text"
              value={newItem.evidence}
              onChange={(e) => setNewItem({ ...newItem, evidence: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAdd}
              disabled={!newItem.title.trim()}
              className="px-3.5 py-1.5 text-sm font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50"
            >
              Add deliverable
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

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          {items.length === 0
            ? 'No explicit deliverables were found in the original request. Add deliverables manually once confirmed with the client.'
            : 'No deliverables match the selected filter.'}
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200">
          {filtered.map((item) => {
            const isEditing = editingId === item.id && draftEdit;
            if (isEditing && draftEdit) {
              return (
                <div key={item.id} className="p-5 bg-slate-50/70 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor={`del-edit-title-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                        Deliverable name
                      </label>
                      <input
                        id={`del-edit-title-${item.id}`}
                        type="text"
                        value={draftEdit.title}
                        onChange={(e) => setDraftEdit({ ...draftEdit, title: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor={`del-edit-status-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                      <select
                        id={`del-edit-status-${item.id}`}
                        value={draftEdit.status}
                        onChange={(e) =>
                          setDraftEdit({
                            ...draftEdit,
                            status: e.target.value as DeliverableStatus,
                          })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      >
                        <option value="Confirmed">Confirmed</option>
                        <option value="Needs Clarification">Requires clarification</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor={`del-edit-desc-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                      Description
                    </label>
                    <input
                      id={`del-edit-desc-${item.id}`}
                      type="text"
                      value={draftEdit.description}
                      onChange={(e) =>
                        setDraftEdit({ ...draftEdit, description: e.target.value })
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor={`del-edit-evidence-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                      Supporting quote
                    </label>
                    <input
                      id={`del-edit-evidence-${item.id}`}
                      type="text"
                      value={draftEdit.evidence ?? ''}
                      onChange={(e) =>
                        setDraftEdit({ ...draftEdit, evidence: e.target.value || null })
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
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
                className={`p-5 flex items-start justify-between gap-4 ${
                  item.completed ? 'bg-slate-50/60' : ''
                }`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => toggleCompleted(item.id)}
                    aria-label={`Mark deliverable complete: ${item.title}`}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer shrink-0"
                  />
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <h2
                        className={`text-base font-semibold ${
                          item.completed ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {item.title}
                      </h2>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span
                        className={`text-xs font-medium ${
                          item.status === 'Confirmed' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {item.status === 'Confirmed' ? 'Confirmed' : 'Requires clarification'}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                    {item.evidence && (
                      <p className="text-xs text-slate-500">
                        Source quote:{' '}
                        <q className="text-slate-700">{decodeHtmlEntities(item.evidence)}</q>
                      </p>
                    )}
                    {item.needsReview && item.reviewReason && (
                      <p className="text-xs text-amber-800">
                        Review note: {item.reviewReason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(item.id);
                      setDraftEdit({ ...item });
                      setConfirmDeleteId(null);
                    }}
                    aria-label={`Edit deliverable: ${item.title}`}
                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                  >
                    <Edit2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="px-2 py-1 text-xs font-medium rounded bg-red-700 text-white hover:bg-red-800"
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
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={`Delete deliverable: ${item.title}`}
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
