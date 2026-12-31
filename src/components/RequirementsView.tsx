import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Edit2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AnalysisResult,
  RequirementCategory,
  RequirementItem,
  RequirementStatus,
} from '../types';
import { formatRequirementsText } from '../lib/formatters';
import { decodeHtmlEntities } from '../lib/text';
import { CopyButton } from './CopyButton';

interface RequirementsViewProps {
  title: string;
  analysis: AnalysisResult | null;
  onUpdateRequirements: (items: RequirementItem[]) => void;
  onGoToHome: () => void;
}

const CATEGORIES: RequirementCategory[] = [
  'Requirement',
  'Feature',
  'Deliverable',
  'Constraint',
  'Deadline',
  'Responsibility',
  'Technical',
];

const STATUS_OPTIONS: RequirementStatus[] = ['Confirmed', 'Unclear', 'Missing'];

type StatusFilter = 'All' | RequirementStatus | 'NeedsReview';

function statusTextColor(status: RequirementStatus): string {
  if (status === 'Confirmed') return 'text-emerald-700';
  if (status === 'Unclear') return 'text-amber-700';
  return 'text-red-700';
}

export function RequirementsView({
  title,
  analysis,
  onUpdateRequirements,
  onGoToHome,
}: RequirementsViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftEdit, setDraftEdit] = useState<RequirementItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [newItem, setNewItem] = useState({
    title: '',
    category: 'Requirement' as RequirementCategory,
    status: 'Unclear' as RequirementStatus,
    detail: '',
    evidence: '',
  });

  const requirements = analysis?.requirements ?? [];

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requirements.filter((item) => {
      if (statusFilter === 'NeedsReview' && !item.needsReview) return false;
      if (
        statusFilter !== 'All' &&
        statusFilter !== 'NeedsReview' &&
        item.status !== statusFilter
      ) {
        return false;
      }
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        (item.evidence ?? '').toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [requirements, statusFilter, categoryFilter, searchQuery]);

  if (!analysis) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12 md:px-10 space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900">Requirement Analysis</h1>
        <div className="rounded-lg border border-slate-200 bg-white p-8 space-y-4">
          <p className="text-sm text-slate-600">
            Analyse a client request first to extract and classify Confirmed, Unclear, and Missing requirements.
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

  const summary = analysis.validationSummary;

  function startEdit(item: RequirementItem) {
    setEditingId(item.id);
    setDraftEdit({ ...item });
    setConfirmDeleteId(null);
  }

  function saveEdit() {
    if (!draftEdit || !draftEdit.title.trim()) return;
    const normalizedEvidence =
      draftEdit.status === 'Missing'
        ? null
        : draftEdit.evidence?.trim()
          ? draftEdit.evidence.trim()
          : null;

    const updated = requirements.map((item) =>
      item.id === draftEdit.id
        ? {
            ...draftEdit,
            title: draftEdit.title.trim(),
            detail: draftEdit.detail.trim() || draftEdit.title.trim(),
            evidence: normalizedEvidence,
            evidenceVerified: normalizedEvidence ? draftEdit.evidenceVerified : false,
          }
        : item
    );
    onUpdateRequirements(updated);
    setEditingId(null);
    setDraftEdit(null);
  }

  function handleDelete(id: string) {
    onUpdateRequirements(requirements.filter((item) => item.id !== id));
    setConfirmDeleteId(null);
    if (editingId === id) {
      setEditingId(null);
      setDraftEdit(null);
    }
  }

  function handleAddNew() {
    if (!newItem.title.trim()) return;
    const evidenceText =
      newItem.status === 'Missing' ? null : newItem.evidence.trim() || null;

    const item: RequirementItem = {
      id: `req-${Date.now()}`,
      title: newItem.title.trim(),
      category: newItem.category,
      status: newItem.status,
      detail: newItem.detail.trim() || newItem.title.trim(),
      evidence: evidenceText,
      evidenceVerified: false,
      needsReview: newItem.status !== 'Missing' && !evidenceText,
      reviewReason:
        newItem.status !== 'Missing' && !evidenceText
          ? 'Added manually without an attached source quote.'
          : null,
    };

    onUpdateRequirements([...requirements, item]);
    setNewItem({
      title: '',
      category: 'Requirement',
      status: 'Unclear',
      detail: '',
      evidence: '',
    });
    setAddingNew(false);
  }

  function toggleNeedsReview(item: RequirementItem) {
    const updated = requirements.map((req) =>
      req.id === item.id
        ? {
            ...req,
            needsReview: !req.needsReview,
            reviewReason: !req.needsReview ? req.reviewReason ?? 'Marked for human review.' : null,
          }
        : req
    );
    onUpdateRequirements(updated);
  }

  const reviewCount = requirements.filter((r) => r.needsReview).length;

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 md:px-10 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Requirement Analysis
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
            <span>{summary.totalRequirements} total</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-emerald-700 font-medium">{summary.confirmedCount} Confirmed</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-amber-700 font-medium">{summary.unclearCount} Unclear</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-red-700 font-medium">{summary.missingCount} Missing</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{summary.verifiedEvidenceCount} verified quotes</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <CopyButton text={formatRequirementsText(title, requirements)} label="Copy analysis" />
          <button
            type="button"
            onClick={() => setAddingNew(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add item</span>
          </button>
        </div>
      </div>

      {summary.notes.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-950 space-y-1">
          <p className="font-semibold text-xs text-amber-900">Validation checks applied</p>
          <ul className="list-disc pl-5 space-y-0.5 text-xs text-amber-900 leading-relaxed">
            {summary.notes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter requirements by classification"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70"
        >
          {(
            [
              { id: 'All', label: `All (${requirements.length})` },
              { id: 'Confirmed', label: `Confirmed (${summary.confirmedCount})` },
              { id: 'Unclear', label: `Unclear (${summary.unclearCount})` },
              { id: 'Missing', label: `Missing (${summary.missingCount})` },
              { id: 'NeedsReview', label: `Needs review (${reviewCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-52">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items..."
              aria-label="Search requirements"
              className="w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="All">All categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {addingNew && (
        <div className="rounded-lg border border-blue-200 bg-white p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Add requirement item</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-1">
              <label htmlFor="req-new-title" className="block text-xs font-medium text-slate-700 mb-1">Title</label>
              <input
                id="req-new-title"
                type="text"
                value={newItem.title}
                onChange={(e) => setNewItem({ ...newItem, title: e.target.value })}
                placeholder="e.g., Target launch deadline"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="req-new-cat" className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                id="req-new-cat"
                value={newItem.category}
                onChange={(e) =>
                  setNewItem({ ...newItem, category: e.target.value as RequirementCategory })
                }
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="req-new-status" className="block text-xs font-medium text-slate-700 mb-1">Classification</label>
              <select
                id="req-new-status"
                value={newItem.status}
                onChange={(e) =>
                  setNewItem({ ...newItem, status: e.target.value as RequirementStatus })
                }
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="req-new-detail" className="block text-xs font-medium text-slate-700 mb-1">Detail</label>
            <textarea
              id="req-new-detail"
              rows={2}
              value={newItem.detail}
              onChange={(e) => setNewItem({ ...newItem, detail: e.target.value })}
              placeholder="Explain what is confirmed, unclear, or missing."
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          {newItem.status !== 'Missing' && (
            <div>
              <label htmlFor="req-new-evidence" className="block text-xs font-medium text-slate-700 mb-1">
                Supporting quote from original request
              </label>
              <input
                id="req-new-evidence"
                type="text"
                value={newItem.evidence}
                onChange={(e) => setNewItem({ ...newItem, evidence: e.target.value })}
                placeholder="Exact phrase from the client request"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddNew}
              disabled={!newItem.title.trim()}
              className="px-3.5 py-1.5 text-sm font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50"
            >
              Add item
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
          No requirement items match the current filter.
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200">
          {filtered.map((item) => {
            const isEditing = editingId === item.id && draftEdit;
            if (isEditing && draftEdit) {
              return (
                <div key={item.id} className="p-5 bg-slate-50/60 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor={`req-edit-title-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                      <input
                        id={`req-edit-title-${item.id}`}
                        type="text"
                        value={draftEdit.title}
                        onChange={(e) => setDraftEdit({ ...draftEdit, title: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor={`req-edit-cat-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                      <select
                        id={`req-edit-cat-${item.id}`}
                        value={draftEdit.category}
                        onChange={(e) =>
                          setDraftEdit({
                            ...draftEdit,
                            category: e.target.value as RequirementCategory,
                          })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`req-edit-status-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                        Classification
                      </label>
                      <select
                        id={`req-edit-status-${item.id}`}
                        value={draftEdit.status}
                        onChange={(e) =>
                          setDraftEdit({
                            ...draftEdit,
                            status: e.target.value as RequirementStatus,
                          })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor={`req-edit-detail-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">Detail</label>
                    <textarea
                      id={`req-edit-detail-${item.id}`}
                      rows={2}
                      value={draftEdit.detail}
                      onChange={(e) => setDraftEdit({ ...draftEdit, detail: e.target.value })}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  {draftEdit.status !== 'Missing' && (
                    <div>
                      <label htmlFor={`req-edit-evidence-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                        Supporting quote
                      </label>
                      <input
                        id={`req-edit-evidence-${item.id}`}
                        type="text"
                        value={draftEdit.evidence ?? ''}
                        onChange={(e) =>
                          setDraftEdit({ ...draftEdit, evidence: e.target.value || null })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={saveEdit}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Save changes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setDraftEdit(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div key={item.id} className="p-5 hover:bg-slate-50/50 transition-colors">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className={`font-semibold ${statusTextColor(item.status)}`}>
                        {item.status}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-600">{item.category}</span>
                      {item.needsReview && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Needs human review</span>
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="text-base font-semibold text-slate-900">{item.title}</h2>
                    <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">
                      {item.detail}
                    </p>

                    {item.status !== 'Missing' && item.evidence && (
                      <p className="text-sm text-slate-600 bg-slate-50 rounded-md border border-slate-200 px-3 py-2 max-w-3xl">
                        <span className="text-xs font-medium text-slate-500 mr-1.5">
                          Evidence ({item.evidenceVerified ? 'matched in source' : 'unverified'}):
                        </span>
                        <q className="text-slate-800">{decodeHtmlEntities(item.evidence)}</q>
                      </p>
                    )}

                    {item.status === 'Missing' && (
                      <p className="text-xs text-slate-500">
                        Not provided in the original client request.
                      </p>
                    )}

                    {item.needsReview && item.reviewReason && (
                      <p className="text-xs text-amber-800">
                        Review note: {item.reviewReason}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleNeedsReview(item)}
                      title={item.needsReview ? 'Mark reviewed' : 'Flag for review'}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
                    >
                      {item.needsReview ? 'Clear flag' : 'Flag review'}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      aria-label={`Edit ${item.title}`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1 ml-1">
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
                        aria-label={`Delete ${item.title}`}
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
