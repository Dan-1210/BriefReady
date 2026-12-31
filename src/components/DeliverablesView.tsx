import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  CheckSquare,
  Edit2,
  HelpCircle,
  Plus,
  Quote,
  Trash2,
  X,
} from 'lucide-react';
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
      <div className="max-w-4xl mx-auto px-5 py-12 md:px-10 space-y-5">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900">
          Deliverables Checklist
        </h1>
        <div className="surface-card p-10 md:p-12 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
            <CheckSquare className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">No deliverables tracked yet</h2>
            <p className="text-sm text-slate-600 max-w-md leading-relaxed">
              Analyse a client request first to generate an evidence-based deliverables checklist ready to track and copy.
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

  const completedCount = items.filter((i) => i.completed).length;
  const confirmedCount = items.filter((i) => i.status === 'Confirmed').length;
  const clarifyCount = items.filter((i) => i.status === 'Needs Clarification').length;
  const completedPct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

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
    <div className="max-w-6xl mx-auto px-5 py-8 md:px-10 md:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/90 pb-5">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-slate-900">
            Deliverables Checklist
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
            <span className="font-semibold text-slate-800">
              {completedCount} of {items.length} completed
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-teal-800 font-semibold">{confirmedCount} Confirmed</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-amber-800 font-semibold">
              {clarifyCount} Requires clarification
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyButton text={formatChecklistText(title, items)} label="Copy checklist" />
          <button
            type="button"
            onClick={() => setAddingNew(true)}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add deliverable</span>
          </button>
        </div>
      </div>

      {items.length > 0 && (
        <div className="surface-card px-5 py-4 flex flex-wrap items-center gap-4">
          <span className="text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap">
            {completedCount} of {items.length} completed
          </span>
          <div className="flex-1 min-w-[160px] h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-600 via-violet-500 to-teal-500 transition-all duration-300"
              style={{ width: `${completedPct}%` }}
            />
          </div>
          <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
            {completedPct}%
          </span>
        </div>
      )}

      <div
        role="group"
        aria-label="Filter deliverables"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/75"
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
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 tabular-nums ${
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
        <div className="surface-card border-indigo-200 p-5 md:p-6 space-y-4">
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
                className="input-field w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="del-new-status" className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                id="del-new-status"
                value={newItem.status}
                onChange={(e) =>
                  setNewItem({ ...newItem, status: e.target.value as DeliverableStatus })
                }
                className="input-field w-full px-3 py-2 text-sm"
              >
                <option value="Confirmed">Confirmed</option>
                <option value="Needs Clarification">Requires clarification</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="del-new-desc" className="block text-xs font-medium text-slate-700 mb-1">
              Description
            </label>
            <input
              id="del-new-desc"
              type="text"
              value={newItem.description}
              onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
              className="input-field w-full px-3 py-2 text-sm"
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
              className="input-field w-full px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleAdd}
              disabled={!newItem.title.trim()}
              className="btn-primary px-4 py-2 text-sm font-medium"
            >
              Add deliverable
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

      {filtered.length === 0 ? (
        <div className="surface-card p-10 text-center text-sm text-slate-600">
          {items.length === 0
            ? 'No explicit deliverables were found in the original request. Add deliverables manually once confirmed with the client.'
            : 'No deliverables match the selected filter.'}
        </div>
      ) : (
        <div className="surface-card overflow-hidden divide-y divide-slate-200/90">
          {filtered.map((item) => {
            const isEditing = editingId === item.id && draftEdit;
            if (isEditing && draftEdit) {
              return (
                <div key={item.id} className="p-5 md:p-7 bg-slate-50/80 space-y-4">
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
                        className="input-field w-full px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor={`del-edit-status-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                        Status
                      </label>
                      <select
                        id={`del-edit-status-${item.id}`}
                        value={draftEdit.status}
                        onChange={(e) =>
                          setDraftEdit({
                            ...draftEdit,
                            status: e.target.value as DeliverableStatus,
                          })
                        }
                        className="input-field w-full px-3 py-2 text-sm"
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
                      className="input-field w-full px-3 py-2 text-sm"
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
                      className="input-field w-full px-3 py-2 text-sm"
                    />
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
                className={`p-5 md:px-7 md:py-6 flex items-start justify-between gap-4 transition-colors ${
                  item.completed ? 'bg-slate-50/75' : 'hover:bg-slate-50/45'
                }`}
              >
                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => toggleCompleted(item.id)}
                    aria-label={`Mark deliverable complete: ${item.title}`}
                    className="mt-1 h-4.5 w-4.5 rounded border-slate-300 cursor-pointer shrink-0"
                  />
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <h2
                        className={`text-base font-semibold leading-snug ${
                          item.completed ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {item.title}
                      </h2>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          item.status === 'Confirmed' ? 'text-teal-800' : 'text-amber-800'
                        }`}
                      >
                        {item.status === 'Confirmed' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                        ) : (
                          <HelpCircle className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                        )}
                        <span>
                          {item.status === 'Confirmed' ? 'Confirmed' : 'Requires clarification'}
                        </span>
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed max-w-[70ch]">
                      {item.description}
                    </p>
                    {item.evidence && (
                      <p className="text-xs text-slate-600 inline-flex items-start gap-1.5 leading-relaxed">
                        <Quote className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          Source quote:{' '}
                          <span className="text-slate-800 font-medium">
                            &ldquo;{decodeHtmlEntities(item.evidence)}&rdquo;
                          </span>
                        </span>
                      </p>
                    )}
                    {item.needsReview && item.reviewReason && (
                      <p className="text-xs text-amber-800 leading-relaxed">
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
                    className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    <Edit2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="px-2.5 py-1 text-xs font-medium rounded-lg bg-red-700 text-white hover:bg-red-800 transition-colors"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="btn-secondary px-2.5 py-1 text-xs font-medium"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={`Delete deliverable: ${item.title}`}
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
