import { useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import type { AnalysisResult, ProjectBrief } from '../types';
import { formatFullReportText, formatProjectBriefText } from '../lib/formatters';
import { CopyButton } from './CopyButton';

interface ProjectBriefViewProps {
  title: string;
  onChangeTitle: (value: string) => void;
  analysis: AnalysisResult | null;
  onUpdateBrief: (brief: ProjectBrief) => void;
  onGoToHome: () => void;
}

type ListFieldKey =
  | 'objectives'
  | 'confirmedRequirements'
  | 'featuresAndFunctionality'
  | 'deliverables'
  | 'technicalRequirements'
  | 'constraints'
  | 'responsibilities'
  | 'unresolvedDecisions';

interface BriefListSectionProps {
  label: string;
  description: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
}

function BriefListSection({
  label,
  description,
  items,
  onChange,
  placeholder,
}: BriefListSectionProps) {
  const [newEntry, setNewEntry] = useState('');

  function addEntry() {
    const trimmed = newEntry.trim();
    if (!trimmed) return;
    onChange([...items, trimmed]);
    setNewEntry('');
  }

  function updateEntry(index: number, value: string) {
    onChange(items.map((item, idx) => (idx === index ? value : item)));
  }

  function removeEntry(index: number) {
    onChange(items.filter((_, idx) => idx !== index));
  }

  return (
    <section className="py-6 border-t border-slate-200 space-y-3">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{label}</h2>
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
      </div>

      {items.length === 0 ? (
        <p className="text-sm italic text-slate-500">To be confirmed</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="text-slate-400 select-none mt-2 text-xs leading-none"
              >
                •
              </span>
              <input
                type="text"
                value={item}
                onChange={(e) => updateEntry(idx, e.target.value)}
                aria-label={`${label} item ${idx + 1}`}
                className="flex-1 rounded-md border border-transparent hover:border-slate-200 focus:border-blue-600 bg-transparent focus:bg-white px-2.5 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              <button
                type="button"
                onClick={() => removeEntry(idx)}
                aria-label={`Remove ${label} item ${idx + 1}`}
                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md shrink-0"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-2 pt-1 max-w-2xl">
        <input
          type="text"
          value={newEntry}
          onChange={(e) => setNewEntry(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addEntry();
            }
          }}
          placeholder={placeholder}
          aria-label={`Add item to ${label}`}
          className="flex-1 rounded-md border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
        <button
          type="button"
          onClick={addEntry}
          disabled={!newEntry.trim()}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>
    </section>
  );
}

const LIST_SECTIONS: Array<{
  key: ListFieldKey;
  label: string;
  description: string;
  placeholder: string;
}> = [
  {
    key: 'objectives',
    label: 'Objectives',
    description: 'Goals explicitly stated by the client.',
    placeholder: 'Add a confirmed objective...',
  },
  {
    key: 'confirmedRequirements',
    label: 'Confirmed requirements',
    description: 'Requirements backed directly by the original request.',
    placeholder: 'Add a confirmed requirement...',
  },
  {
    key: 'featuresAndFunctionality',
    label: 'Features and functionality',
    description: 'Explicitly requested capabilities or user flows.',
    placeholder: 'Add a confirmed feature...',
  },
  {
    key: 'deliverables',
    label: 'Deliverables',
    description: 'Expected outputs stated by the client.',
    placeholder: 'Add a deliverable...',
  },
  {
    key: 'technicalRequirements',
    label: 'Technical requirements',
    description: 'Only technologies, integrations, or platforms explicitly stated.',
    placeholder: 'Add a technical requirement...',
  },
  {
    key: 'constraints',
    label: 'Constraints',
    description: 'Budget limits, compliance needs, or operational restrictions stated.',
    placeholder: 'Add a constraint...',
  },
  {
    key: 'responsibilities',
    label: 'Responsibilities',
    description: 'Confirmed ownership between client and delivery team.',
    placeholder: 'Add a responsibility...',
  },
  {
    key: 'unresolvedDecisions',
    label: 'Unresolved decisions',
    description: 'Open items that must be clarified before signing off or starting build.',
    placeholder: 'Add an open decision...',
  },
];

export function ProjectBriefView({
  title,
  onChangeTitle,
  analysis,
  onUpdateBrief,
  onGoToHome,
}: ProjectBriefViewProps) {
  if (!analysis) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12 md:px-10 space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900">Editable Project Brief</h1>
        <div className="rounded-lg border border-slate-200 bg-white p-8 space-y-4">
          <p className="text-sm text-slate-600">
            Analyse a client request first to generate an evidence-backed project brief.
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

  const brief = analysis.projectBrief;

  function updateField<K extends keyof ProjectBrief>(key: K, value: ProjectBrief[K]) {
    onUpdateBrief({
      ...brief,
      [key]: value,
    });
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-8 md:px-10 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Editable Project Brief
          </h1>
          <p className="text-sm text-slate-600">
            Built from confirmed details only. Unresolved sections display &ldquo;To be confirmed&rdquo;.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyButton
            text={formatProjectBriefText(title, brief)}
            label="Copy brief"
            variant="primary"
          />
          <CopyButton
            text={formatFullReportText(title, analysis)}
            label="Copy full report"
          />
        </div>
      </div>

      {analysis.validationSummary.notes.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-950 space-y-1">
          <p className="font-semibold text-xs text-amber-900">Validation checks applied</p>
          <ul className="list-disc pl-5 space-y-0.5 text-xs text-amber-900 leading-relaxed">
            {analysis.validationSummary.notes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      <article className="rounded-lg border border-slate-200 bg-white px-6 py-7 md:px-10 md:py-9 space-y-6">
        <div className="space-y-2">
          <label htmlFor="brief-title-input" className="text-xs font-medium text-slate-500">
            Project brief title
          </label>
          <input
            id="brief-title-input"
            type="text"
            value={title}
            onChange={(e) => onChangeTitle(e.target.value)}
            placeholder="Untitled Project Brief"
            className="w-full text-xl md:text-2xl font-semibold tracking-tight text-slate-900 border border-transparent hover:border-slate-200 focus:border-blue-600 rounded-md px-2 py-1 -mx-2 bg-transparent focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <section className="pt-4 border-t border-slate-200 space-y-2">
          <label htmlFor="brief-overview" className="block text-base font-semibold text-slate-900">
            Project overview
          </label>
          <textarea
            id="brief-overview"
            rows={4}
            value={brief.overview}
            onChange={(e) => updateField('overview', e.target.value)}
            placeholder="To be confirmed"
            className="w-full rounded-md border border-slate-200 bg-slate-50/40 px-3.5 py-2.5 text-sm md:text-[15px] leading-relaxed text-slate-800 focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </section>

        {LIST_SECTIONS.slice(0, 6).map((section) => (
          <BriefListSection
            key={section.key}
            label={section.label}
            description={section.description}
            items={brief[section.key]}
            onChange={(next) => updateField(section.key, next)}
            placeholder={section.placeholder}
          />
        ))}

        <section className="py-6 border-t border-slate-200 space-y-2">
          <label htmlFor="brief-timeline" className="block text-base font-semibold text-slate-900">
            Timeline and deadlines
          </label>
          <p className="text-xs text-slate-500">
            Explicit dates or schedules mentioned by the client. Use &ldquo;To be confirmed&rdquo; if none were given.
          </p>
          <textarea
            id="brief-timeline"
            rows={2}
            value={brief.timelineAndDeadlines}
            onChange={(e) => updateField('timelineAndDeadlines', e.target.value)}
            placeholder="To be confirmed"
            className="w-full rounded-md border border-slate-200 bg-slate-50/40 px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </section>

        {LIST_SECTIONS.slice(6).map((section) => (
          <BriefListSection
            key={section.key}
            label={section.label}
            description={section.description}
            items={brief[section.key]}
            onChange={(next) => updateField(section.key, next)}
            placeholder={section.placeholder}
          />
        ))}

        <div className="pt-2">
          <BriefListSection
            label="Optional suggestions (not confirmed)"
            description="Recommendations for discussion only. These were not requested by the client and are not part of the confirmed scope."
            items={brief.suggestions ?? []}
            onChange={(next) => updateField('suggestions', next)}
            placeholder="Add an optional suggestion to discuss with the client..."
          />
        </div>
      </article>
    </div>
  );
}
