import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Edit2,
  HelpCircle,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AnalysisResult,
  ClarificationQuestion,
  ImpactArea,
  QuestionPriority,
} from '../types';
import { formatQuestionsText, formatSingleQuestionText } from '../lib/formatters';
import { CopyButton } from './CopyButton';

interface QuestionsViewProps {
  title: string;
  analysis: AnalysisResult | null;
  onUpdateQuestions: (items: ClarificationQuestion[]) => void;
  onGoToHome: () => void;
}

const PRIORITIES: QuestionPriority[] = ['High', 'Medium', 'Low'];
const IMPACT_AREAS: ImpactArea[] = ['Scope', 'Cost', 'Effort', 'Timeline', 'Deliverables'];
const PRIORITY_RANK: Record<QuestionPriority, number> = { High: 0, Medium: 1, Low: 2 };

type FilterMode = 'All' | 'Open' | 'Resolved' | QuestionPriority;

function priorityMeta(priority: QuestionPriority) {
  if (priority === 'High') {
    return {
      textClass: 'text-red-700',
      Icon: AlertCircle,
    };
  }
  if (priority === 'Medium') {
    return {
      textClass: 'text-amber-800',
      Icon: HelpCircle,
    };
  }
  return {
    textClass: 'text-slate-600',
    Icon: Minus,
  };
}

export function QuestionsView({
  title,
  analysis,
  onUpdateQuestions,
  onGoToHome,
}: QuestionsViewProps) {
  const [filter, setFilter] = useState<FilterMode>('All');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftEdit, setDraftEdit] = useState<ClarificationQuestion | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [newQuestion, setNewQuestion] = useState({
    question: '',
    priority: 'High' as QuestionPriority,
    impactArea: 'Scope' as ImpactArea,
    rationale: '',
    relatedItem: '',
  });

  const questions = analysis?.clarificationQuestions ?? [];

  const filtered = useMemo(() => {
    const list = questions.filter((q) => {
      if (filter === 'Open') return !q.resolved;
      if (filter === 'Resolved') return q.resolved;
      if (filter === 'High' || filter === 'Medium' || filter === 'Low') {
        return q.priority === filter;
      }
      return true;
    });
    return [...list].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  }, [questions, filter]);

  if (!analysis) {
    return (
      <div className="max-w-4xl mx-auto px-5 py-12 md:px-10 space-y-5">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900">
          Clarification Questions
        </h1>
        <div className="surface-card p-10 md:p-12 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
            <HelpCircle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">No questions generated yet</h2>
            <p className="text-sm text-slate-600 max-w-md leading-relaxed">
              Analyse a client request first to generate prioritised follow-up questions ranked by scope, cost, effort, and timeline impact.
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

  const openCount = questions.filter((q) => !q.resolved).length;
  const resolvedCount = questions.length - openCount;
  const highCount = questions.filter((q) => q.priority === 'High').length;
  const mediumCount = questions.filter((q) => q.priority === 'Medium').length;
  const lowCount = questions.filter((q) => q.priority === 'Low').length;
  const resolvedPct = questions.length > 0 ? Math.round((resolvedCount / questions.length) * 100) : 0;

  function sortAndUpdate(items: ClarificationQuestion[]) {
    const sorted = [...items].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
    onUpdateQuestions(sorted);
  }

  function toggleResolved(id: string) {
    sortAndUpdate(
      questions.map((q) => (q.id === id ? { ...q, resolved: !q.resolved } : q))
    );
  }

  function updateAnswer(id: string, answer: string) {
    onUpdateQuestions(
      questions.map((q) => (q.id === id ? { ...q, clientAnswer: answer } : q))
    );
  }

  function saveEdit() {
    if (!draftEdit || !draftEdit.question.trim()) return;
    sortAndUpdate(
      questions.map((q) =>
        q.id === draftEdit.id
          ? {
              ...draftEdit,
              question: draftEdit.question.trim(),
              rationale: draftEdit.rationale.trim(),
              relatedItem: draftEdit.relatedItem?.trim() || null,
            }
          : q
      )
    );
    setEditingId(null);
    setDraftEdit(null);
  }

  function handleAdd() {
    if (!newQuestion.question.trim()) return;
    const item: ClarificationQuestion = {
      id: `q-${Date.now()}`,
      question: newQuestion.question.trim().endsWith('?')
        ? newQuestion.question.trim()
        : `${newQuestion.question.trim()}?`,
      priority: newQuestion.priority,
      impactArea: newQuestion.impactArea,
      rationale:
        newQuestion.rationale.trim() ||
        'Helps clarify scope before development begins.',
      relatedItem: newQuestion.relatedItem.trim() || null,
      resolved: false,
      clientAnswer: '',
    };
    sortAndUpdate([...questions, item]);
    setNewQuestion({
      question: '',
      priority: 'High',
      impactArea: 'Scope',
      rationale: '',
      relatedItem: '',
    });
    setAddingNew(false);
  }

  function handleDelete(id: string) {
    onUpdateQuestions(questions.filter((q) => q.id !== id));
    setConfirmDeleteId(null);
  }

  return (
    <div className="max-w-6xl mx-auto px-5 py-8 md:px-10 md:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/90 pb-5">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-slate-900">
            Clarification Questions
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
            <span className="font-semibold text-slate-800">{openCount} open</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-red-700 font-semibold">{highCount} High</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-amber-800 font-semibold">{mediumCount} Medium</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{lowCount} Low</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyButton
            text={formatQuestionsText(title, questions, true)}
            label="Copy all questions"
          />
          <button
            type="button"
            onClick={() => setAddingNew(true)}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add question</span>
          </button>
        </div>
      </div>

      {questions.length > 0 && (
        <div className="surface-card px-5 py-4 flex flex-wrap items-center gap-4">
          <span className="text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap">
            {resolvedCount} of {questions.length} resolved
          </span>
          <div className="flex-1 min-w-[160px] h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-600 to-teal-500 transition-all duration-300"
              style={{ width: `${resolvedPct}%` }}
            />
          </div>
          <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
            {resolvedPct}%
          </span>
        </div>
      )}

      <div
        role="group"
        aria-label="Filter clarification questions"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/75"
      >
        {(
          [
            { id: 'All', label: `All (${questions.length})` },
            { id: 'Open', label: `Open (${openCount})` },
            { id: 'Resolved', label: `Resolved (${resolvedCount})` },
            { id: 'High', label: `High (${highCount})` },
            { id: 'Medium', label: `Medium (${mediumCount})` },
            { id: 'Low', label: `Low (${lowCount})` },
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
          <h2 className="text-sm font-semibold text-slate-900">Add clarification question</h2>
          <div>
            <label htmlFor="q-new-text" className="block text-xs font-medium text-slate-700 mb-1">
              Question
            </label>
            <input
              id="q-new-text"
              type="text"
              value={newQuestion.question}
              onChange={(e) => setNewQuestion({ ...newQuestion, question: e.target.value })}
              placeholder="Write a specific question for the client..."
              className="input-field w-full px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label htmlFor="q-new-priority" className="block text-xs font-medium text-slate-700 mb-1">
                Priority
              </label>
              <select
                id="q-new-priority"
                value={newQuestion.priority}
                onChange={(e) =>
                  setNewQuestion({
                    ...newQuestion,
                    priority: e.target.value as QuestionPriority,
                  })
                }
                className="input-field w-full px-3 py-2 text-sm"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="q-new-impact" className="block text-xs font-medium text-slate-700 mb-1">
                Primary impact
              </label>
              <select
                id="q-new-impact"
                value={newQuestion.impactArea}
                onChange={(e) =>
                  setNewQuestion({
                    ...newQuestion,
                    impactArea: e.target.value as ImpactArea,
                  })
                }
                className="input-field w-full px-3 py-2 text-sm"
              >
                {IMPACT_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="q-new-related" className="block text-xs font-medium text-slate-700 mb-1">
                Related item (optional)
              </label>
              <input
                id="q-new-related"
                type="text"
                value={newQuestion.relatedItem}
                onChange={(e) => setNewQuestion({ ...newQuestion, relatedItem: e.target.value })}
                placeholder="e.g., Payment integration"
                className="input-field w-full px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="q-new-rationale" className="block text-xs font-medium text-slate-700 mb-1">
              Why it matters
            </label>
            <input
              id="q-new-rationale"
              type="text"
              value={newQuestion.rationale}
              onChange={(e) => setNewQuestion({ ...newQuestion, rationale: e.target.value })}
              placeholder="Explain how this affects scope, cost, effort, or timeline."
              className="input-field w-full px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleAdd}
              disabled={!newQuestion.question.trim()}
              className="btn-primary px-4 py-2 text-sm font-medium"
            >
              Add question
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
          No clarification questions match the selected filter.
        </div>
      ) : (
        <div className="surface-card overflow-hidden divide-y divide-slate-200/90">
          {filtered.map((q) => {
            const isEditing = editingId === q.id && draftEdit;
            if (isEditing && draftEdit) {
              return (
                <div key={q.id} className="p-5 md:p-7 bg-slate-50/80 space-y-4">
                  <div>
                    <label htmlFor={`q-edit-text-${q.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                      Question
                    </label>
                    <textarea
                      id={`q-edit-text-${q.id}`}
                      rows={2}
                      value={draftEdit.question}
                      onChange={(e) => setDraftEdit({ ...draftEdit, question: e.target.value })}
                      className="input-field w-full px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor={`q-edit-priority-${q.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                        Priority
                      </label>
                      <select
                        id={`q-edit-priority-${q.id}`}
                        value={draftEdit.priority}
                        onChange={(e) =>
                          setDraftEdit({
                            ...draftEdit,
                            priority: e.target.value as QuestionPriority,
                          })
                        }
                        className="input-field w-full px-3 py-2 text-sm"
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`q-edit-impact-${q.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                        Primary impact
                      </label>
                      <select
                        id={`q-edit-impact-${q.id}`}
                        value={draftEdit.impactArea}
                        onChange={(e) =>
                          setDraftEdit({
                            ...draftEdit,
                            impactArea: e.target.value as ImpactArea,
                          })
                        }
                        className="input-field w-full px-3 py-2 text-sm"
                      >
                        {IMPACT_AREAS.map((area) => (
                          <option key={area} value={area}>
                            {area}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`q-edit-related-${q.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                        Related item
                      </label>
                      <input
                        id={`q-edit-related-${q.id}`}
                        type="text"
                        value={draftEdit.relatedItem ?? ''}
                        onChange={(e) =>
                          setDraftEdit({ ...draftEdit, relatedItem: e.target.value || null })
                        }
                        className="input-field w-full px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor={`q-edit-rationale-${q.id}`} className="block text-xs font-medium text-slate-700 mb-1">
                      Why it matters
                    </label>
                    <input
                      id={`q-edit-rationale-${q.id}`}
                      type="text"
                      value={draftEdit.rationale}
                      onChange={(e) => setDraftEdit({ ...draftEdit, rationale: e.target.value })}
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

            const { textClass, Icon: PriorityIcon } = priorityMeta(q.priority);

            return (
              <div
                key={q.id}
                className={`p-5 md:px-7 md:py-6 space-y-3.5 transition-colors ${
                  q.resolved ? 'bg-slate-50/75' : 'hover:bg-slate-50/45'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
                  <div className="flex items-start gap-3.5 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={q.resolved}
                      onChange={() => toggleResolved(q.id)}
                      aria-label={`Mark question resolved: ${q.question}`}
                      className="mt-1 h-4.5 w-4.5 rounded border-slate-300 cursor-pointer shrink-0"
                    />
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className={`inline-flex items-center gap-1 font-semibold ${textClass}`}>
                          <PriorityIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{q.priority} priority</span>
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-slate-600 font-medium">Impact: {q.impactArea}</span>
                        {q.relatedItem && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-slate-500">Related: {q.relatedItem}</span>
                          </>
                        )}
                      </div>

                      <p
                        className={`text-base font-semibold leading-snug max-w-[72ch] ${
                          q.resolved ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {q.question}
                      </p>

                      {q.rationale && (
                        <p className="text-sm text-slate-600 leading-relaxed max-w-[70ch]">
                          {q.rationale}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 pl-8 sm:pl-0">
                    <CopyButton
                      text={formatSingleQuestionText(q)}
                      label="Copy"
                      copiedLabel="Copied!"
                      size="sm"
                      ariaLabel={`Copy question: ${q.question}`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(q.id);
                        setDraftEdit({ ...q });
                        setConfirmDeleteId(null);
                      }}
                      aria-label={`Edit question: ${q.question}`}
                      className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    {confirmDeleteId === q.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDelete(q.id)}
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
                        onClick={() => setConfirmDeleteId(q.id)}
                        aria-label={`Delete question: ${q.question}`}
                        className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="pl-8">
                  <label htmlFor={`answer-${q.id}`} className="sr-only">
                    Client answer for {q.question}
                  </label>
                  <input
                    id={`answer-${q.id}`}
                    type="text"
                    value={q.clientAnswer}
                    onChange={(e) => updateAnswer(q.id, e.target.value)}
                    placeholder="Record the client's answer here once confirmed..."
                    className="input-field w-full max-w-2xl bg-[#f9fafc] px-3.5 py-2 text-sm focus:bg-white"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
