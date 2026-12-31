import { useMemo, useState } from 'react';
import { ArrowRight, Check, Edit2, Plus, Trash2, X } from 'lucide-react';
import type {
  AnalysisResult,
  ClarificationQuestion,
  ImpactArea,
  QuestionPriority,
} from '../types';
import { formatQuestionsText } from '../lib/formatters';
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

function priorityTextColor(priority: QuestionPriority): string {
  if (priority === 'High') return 'text-red-700';
  if (priority === 'Medium') return 'text-amber-700';
  return 'text-slate-600';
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
      <div className="max-w-4xl mx-auto px-6 py-12 md:px-10 space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900">Clarification Questions</h1>
        <div className="rounded-lg border border-slate-200 bg-white p-8 space-y-4">
          <p className="text-sm text-slate-600">
            Analyse a client request first to generate prioritised clarification questions.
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

  const openCount = questions.filter((q) => !q.resolved).length;
  const highCount = questions.filter((q) => q.priority === 'High').length;
  const mediumCount = questions.filter((q) => q.priority === 'Medium').length;
  const lowCount = questions.filter((q) => q.priority === 'Low').length;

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
    <div className="max-w-5xl mx-auto px-6 py-8 md:px-10 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Clarification Questions
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
            <span>{openCount} open</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-red-700 font-medium">{highCount} High</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-amber-700 font-medium">{mediumCount} Medium</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{lowCount} Low</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <CopyButton
            text={formatQuestionsText(title, questions, false)}
            label="Copy open questions"
          />
          <button
            type="button"
            onClick={() => setAddingNew(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add question</span>
          </button>
        </div>
      </div>

      <div
        role="group"
        aria-label="Filter clarification questions"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70"
      >
        {(
          [
            { id: 'All', label: `All (${questions.length})` },
            { id: 'Open', label: `Open (${openCount})` },
            { id: 'Resolved', label: `Resolved (${questions.length - openCount})` },
            { id: 'High', label: `High (${highCount})` },
            { id: 'Medium', label: `Medium (${mediumCount})` },
            { id: 'Low', label: `Low (${lowCount})` },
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
          <h2 className="text-sm font-semibold text-slate-900">Add clarification question</h2>
          <div>
            <label htmlFor="q-new-text" className="block text-xs font-medium text-slate-700 mb-1">Question</label>
            <input
              id="q-new-text"
              type="text"
              value={newQuestion.question}
              onChange={(e) => setNewQuestion({ ...newQuestion, question: e.target.value })}
              placeholder="Write a specific question for the client..."
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label htmlFor="q-new-priority" className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                id="q-new-priority"
                value={newQuestion.priority}
                onChange={(e) =>
                  setNewQuestion({
                    ...newQuestion,
                    priority: e.target.value as QuestionPriority,
                  })
                }
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="q-new-impact" className="block text-xs font-medium text-slate-700 mb-1">Primary impact</label>
              <select
                id="q-new-impact"
                value={newQuestion.impactArea}
                onChange={(e) =>
                  setNewQuestion({
                    ...newQuestion,
                    impactArea: e.target.value as ImpactArea,
                  })
                }
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm bg-white"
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
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="q-new-rationale" className="block text-xs font-medium text-slate-700 mb-1">Why it matters</label>
            <input
              id="q-new-rationale"
              type="text"
              value={newQuestion.rationale}
              onChange={(e) => setNewQuestion({ ...newQuestion, rationale: e.target.value })}
              placeholder="Explain how this affects scope, cost, effort, or timeline."
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAdd}
              disabled={!newQuestion.question.trim()}
              className="px-3.5 py-1.5 text-sm font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50"
            >
              Add question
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
          No clarification questions match the selected filter.
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200">
          {filtered.map((q) => {
            const isEditing = editingId === q.id && draftEdit;
            if (isEditing && draftEdit) {
              return (
                <div key={q.id} className="p-5 bg-slate-50/70 space-y-3">
                  <div>
                    <label htmlFor={`q-edit-text-${q.id}`} className="block text-xs font-medium text-slate-700 mb-1">Question</label>
                    <textarea
                      id={`q-edit-text-${q.id}`}
                      rows={2}
                      value={draftEdit.question}
                      onChange={(e) => setDraftEdit({ ...draftEdit, question: e.target.value })}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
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
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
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
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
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
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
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
              <div key={q.id} className={`p-5 space-y-3 ${q.resolved ? 'bg-slate-50/60' : ''}`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={q.resolved}
                      onChange={() => toggleResolved(q.id)}
                      aria-label={`Mark question resolved: ${q.question}`}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer shrink-0"
                    />
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className={`font-semibold ${priorityTextColor(q.priority)}`}>
                          {q.priority} priority
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-slate-600">Impact: {q.impactArea}</span>
                        {q.relatedItem && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-slate-500">Related: {q.relatedItem}</span>
                          </>
                        )}
                      </div>

                      <p
                        className={`text-base font-medium leading-snug ${
                          q.resolved ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {q.question}
                      </p>

                      {q.rationale && (
                        <p className="text-sm text-slate-600 leading-relaxed">{q.rationale}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(q.id);
                        setDraftEdit({ ...q });
                        setConfirmDeleteId(null);
                      }}
                      aria-label={`Edit question: ${q.question}`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    {confirmDeleteId === q.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDelete(q.id)}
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
                        onClick={() => setConfirmDeleteId(q.id)}
                        aria-label={`Delete question: ${q.question}`}
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="pl-7">
                  <label htmlFor={`answer-${q.id}`} className="sr-only">
                    Client answer for {q.question}
                  </label>
                  <input
                    id={`answer-${q.id}`}
                    type="text"
                    value={q.clientAnswer}
                    onChange={(e) => updateAnswer(q.id, e.target.value)}
                    placeholder="Record the client's answer here once confirmed..."
                    className="w-full max-w-2xl rounded-md border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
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
