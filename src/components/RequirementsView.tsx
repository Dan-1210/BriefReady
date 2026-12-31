import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Edit2,
  HelpCircle,
  ListChecks,
  Plus,
  Quote,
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

function statusMeta(status: RequirementStatus) {
  if (status === 'Confirmed') {
    return {
      textClass: 'text-teal-800',
      iconClass: 'text-teal-700',
      quoteBoxClass: 'bg-teal-50/55 border-teal-200/75',
      Icon: CheckCircle2,
    };
  }
  if (status === 'Unclear') {
    return {
      textClass: 'text-amber-800',
      iconClass: 'text-amber-700',
      quoteBoxClass: 'bg-amber-50/55 border-amber-200/75',
      Icon: HelpCircle,
    };
  }
  return {
    textClass: 'text-red-700',
    iconClass: 'text-red-600',
    quoteBoxClass: 'bg-slate-50 border-slate-200/80',
    Icon: AlertCircle,
  };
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
  const [addError, setAddError] = useState<string | null>(null);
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
      <div className="max-w-4xl mx-auto px-5 py-12 md:px-10 space-y-5">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900">
          Requirement Analysis
        </h1>
        <div className="surface-card p-10 md:p-12 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
            <ListChecks className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">No requirements extracted yet</h2>
            <p className="text-sm text-slate-600 max-w-md leading-relaxed">
              Analyse a client request first to extract and classify Confirmed, Unclear, and Missing requirements with source quote verification.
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

  const summary = analysis.validationSummary;
  const total = Math.max(1, summary.totalRequirements);
  const confirmedPct = (summary.confirmedCount / total) * 100;
  const unclearPct = (summary.unclearCount / total) * 100;
  const missingPct = (summary.missingCount / total) * 100;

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
    const trimmedTitle = newItem.title.trim();
    if (!trimmedTitle) {
      setAddError('Please enter a requirement title.');
      return;
    }
    const isDuplicate = requirements.some(
      (r) => r.title.toLowerCase() === trimmedTitle.toLowerCase()
    );
    if (isDuplicate) {
      setAddError('A requirement with this title already exists.');
      return;
    }

    setAddError(null);
    const evidenceText =
      newItem.status === 'Missing' ? null : newItem.evidence.trim() || null;

    const item: RequirementItem = {
      id: `req-${Date.now()}`,
      title: trimmedTitle,
      category: newItem.category,
      status: newItem.status,
      detail: newItem.detail.trim() || trimmedTitle,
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
    <div className="max-w-6xl mx-auto px-5 py-8 md:px-10 md:py-10 space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/90 pb-5">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-slate-900">
            Requirement Analysis
          </h1>
          <p className="text-sm text-slate-600">
            Evidence-checked classification separating confirmed scope from unclear statements and missing details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyButton text={formatRequirementsText(title, requirements)} label="Copy analysis" />
          <button
            type="button"
            onClick={() => setAddingNew(true)}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add item</span>
          </button>
        </div>
      </div>

      {/* Real-data proportional classification distribution overview (single clean panel) */}
      <section aria-label="Classification breakdown" className="surface-card p-5 md:p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-semibold text-slate-600">
            Classification distribution across {summary.totalRequirements}{' '}
            {summary.totalRequirements === 1 ? 'requirement' : 'requirements'}
          </p>
          <p className="text-xs font-mono text-slate-500 tabular-nums">
            {summary.verifiedEvidenceCount} / {summary.totalRequirements} source quotes matched
          </p>
        </div>

        {summary.totalRequirements > 0 && (
          <div
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
            role="img"
            aria-label={`${summary.confirmedCount} Confirmed, ${summary.unclearCount} Unclear, ${summary.missingCount} Missing`}
          >
            {confirmedPct > 0 && (
              <div
                className="h-full bg-teal-600 transition-all duration-300"
                style={{ width: `${confirmedPct}%` }}
              />
            )}
            {unclearPct > 0 && (
              <div
                className="h-full bg-amber-500 transition-all duration-300"
                style={{ width: `${unclearPct}%` }}
              />
            )}
            {missingPct > 0 && (
              <div
                className="h-full bg-red-500 transition-all duration-300"
                style={{ width: `${missingPct}%` }}
              />
            )}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'Confirmed' ? 'All' : 'Confirmed')}
            className={`text-left rounded-lg px-2.5 py-2 -mx-2.5 transition-colors ${
              statusFilter === 'Confirmed' ? 'bg-teal-50/90' : 'hover:bg-slate-50'
            }`}
          >
            <p className="text-xs font-semibold text-teal-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              <span>Confirmed</span>
            </p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {summary.confirmedCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'Unclear' ? 'All' : 'Unclear')}
            className={`text-left rounded-lg px-2.5 py-2 -mx-2.5 transition-colors ${
              statusFilter === 'Unclear' ? 'bg-amber-50/90' : 'hover:bg-slate-50'
            }`}
          >
            <p className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              <span>Unclear</span>
            </p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {summary.unclearCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'Missing' ? 'All' : 'Missing')}
            className={`text-left rounded-lg px-2.5 py-2 -mx-2.5 transition-colors ${
              statusFilter === 'Missing' ? 'bg-red-50/90' : 'hover:bg-slate-50'
            }`}
          >
            <p className="text-xs font-semibold text-red-700 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
              <span>Missing</span>
            </p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {summary.missingCount}
            </p>
          </button>

          <div className="px-2.5 py-2 -mx-2.5">
            <p className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Needs review</span>
            </p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {reviewCount}
            </p>
          </div>
        </div>
      </section>



      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter requirements by classification"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/75"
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
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 tabular-nums ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items..."
              aria-label="Search requirements"
              className="input-field w-full pl-9 pr-3 py-1.5 text-sm"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="input-field px-3 py-1.5 text-sm text-slate-700"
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
        <div className="surface-card border-indigo-200 p-5 md:p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Add requirement item</h2>
          {addError && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-medium flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
              <span>{addError}</span>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label htmlFor="req-new-title" className="block text-xs font-medium text-slate-700 mb-1">
                Title <span className="text-red-500">*</span>
              </label>
              <input
                id="req-new-title"
                type="text"
                value={newItem.title}
                onChange={(e) => {
                  setNewItem({ ...newItem, title: e.target.value });
                  if (addError) setAddError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddNew();
                  }
                }}
                placeholder="e.g., Target launch deadline"
                className="input-field w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="req-new-cat" className="block text-xs font-medium text-slate-700 mb-1">
                Category
              </label>
              <select
                id="req-new-cat"
                value={newItem.category}
                onChange={(e) =>
                  setNewItem({ ...newItem, category: e.target.value as RequirementCategory })
                }
                className="input-field w-full px-3 py-2 text-sm"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="req-new-status" className="block text-xs font-medium text-slate-700 mb-1">
                Classification
              </label>
              <select
                id="req-new-status"
                value={newItem.status}
                onChange={(e) =>
                  setNewItem({ ...newItem, status: e.target.value as RequirementStatus })
                }
                className="input-field w-full px-3 py-2 text-sm"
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
            <label htmlFor="req-new-detail" className="block text-xs font-medium text-slate-700 mb-1">
              Detail
            </label>
            <textarea
              id="req-new-detail"
              rows={2}
              value={newItem.detail}
              onChange={(e) => setNewItem({ ...newItem, detail: e.target.value })}
              placeholder="Explain what is confirmed, unclear, or missing."
              className="input-field w-full px-3 py-2 text-sm"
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
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddNew();
                  }
                }}
                placeholder="Exact phrase from the client request"
                className="input-field w-full px-3 py-2 text-sm"
              />
            </div>
          )}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleAddNew}
              className="btn-primary px-4 py-2 text-sm font-medium"
            >
              Add item
            </button>
            <button
              type="button"
              onClick={() => {
                setAddingNew(false);
                setAddError(null);
              }}
              className="btn-secondary px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="surface-card p-10 text-center text-sm text-slate-600">
          No requirement items match the current filter.
        </div>
      ) : (
        <div className="surface-card overflow-hidden divide-y divide-slate-200/90">
          {filtered.map((item) => {
            const isEditing = editingId === item.id && draftEdit;
            if (isEditing && draftEdit) {
              return (
                <div key={item.id} className="p-5 md:p-6 bg-slate-50/80 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor={`req-edit-title-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                        Title
                      </label>
                      <input
                        id={`req-edit-title-${item.id}`}
                        type="text"
                        value={draftEdit.title}
                        onChange={(e) => setDraftEdit({ ...draftEdit, title: e.target.value })}
                        className="input-field w-full px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor={`req-edit-cat-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                        Category
                      </label>
                      <select
                        id={`req-edit-cat-${item.id}`}
                        value={draftEdit.category}
                        onChange={(e) =>
                          setDraftEdit({
                            ...draftEdit,
                            category: e.target.value as RequirementCategory,
                          })
                        }
                        className="input-field w-full px-3 py-2 text-sm"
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
                        className="input-field w-full px-3 py-2 text-sm"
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
                    <label htmlFor={`req-edit-detail-${item.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                      Detail
                    </label>
                    <textarea
                      id={`req-edit-detail-${item.id}`}
                      rows={2}
                      value={draftEdit.detail}
                      onChange={(e) => setDraftEdit({ ...draftEdit, detail: e.target.value })}
                      className="input-field w-full px-3 py-2 text-sm"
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
                        className="input-field w-full px-3 py-2 text-sm"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={saveEdit}
                      className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium"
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
                      className="btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>
              );
            }

            const { textClass, iconClass, quoteBoxClass, Icon: StatusIcon } = statusMeta(item.status);

            return (
              <div key={item.id} className="p-5 md:px-7 md:py-6 hover:bg-slate-50/50 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-3 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className={`inline-flex items-center gap-1.5 font-semibold ${textClass}`}>
                        <StatusIcon className={`w-3.5 h-3.5 ${iconClass}`} aria-hidden="true" />
                        <span>{item.status}</span>
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-600 font-medium">{item.category}</span>
                      {item.needsReview && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                            <span>Needs human review</span>
                          </span>
                        </>
                      )}
                    </div>

                    <div className="space-y-1">
                      <h2 className="text-base font-semibold text-slate-900 leading-snug">
                        {item.title}
                      </h2>
                      <p className="text-sm text-slate-700 leading-relaxed max-w-[72ch]">
                        {item.detail}
                      </p>
                    </div>

                    {item.status !== 'Missing' && item.evidence && (
                      <div
                        className={`rounded-lg border px-4 py-3 max-w-[72ch] flex items-start gap-2.5 ${quoteBoxClass}`}
                      >
                        <Quote className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-1" aria-hidden="true" />
                        <div className="space-y-0.5 text-sm leading-relaxed min-w-0">
                          <p className="text-slate-800 font-medium">
                            &ldquo;{decodeHtmlEntities(item.evidence)}&rdquo;
                          </p>
                          <p className="text-[11.5px] font-medium text-slate-500">
                            Source evidence · {item.evidenceVerified ? 'Matched verbatim in request' : 'Not matched verbatim — verify in source'}
                          </p>
                        </div>
                      </div>
                    )}

                    {item.status === 'Missing' && (
                      <p className="text-xs text-slate-500 italic">
                        Not provided in the original client request.
                      </p>
                    )}

                    {item.needsReview && item.reviewReason && (
                      <p className="text-xs text-amber-800 leading-relaxed">
                        Review note: {item.reviewReason}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0 sm:pt-0.5">
                    <button
                      type="button"
                      onClick={() => toggleNeedsReview(item)}
                      title={item.needsReview ? 'Mark reviewed' : 'Flag for review'}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-indigo-800 hover:bg-indigo-50/80 rounded-lg transition-colors whitespace-nowrap"
                    >
                      {item.needsReview ? 'Clear flag' : 'Flag review'}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      aria-label={`Edit ${item.title}`}
                      className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1 ml-1">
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
                        aria-label={`Delete ${item.title}`}
                        className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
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
