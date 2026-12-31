import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  FileCheck2,
  FileText,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import type { AnalysisResult, ProjectBrief } from '../types';
import { formatProjectBriefText } from '../lib/formatters';
import { getLanguageDisplayLabel } from '../lib/languages';
import { CopyButton } from './CopyButton';

interface ProjectBriefViewProps {
  title: string;
  originalRequest: string;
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
  indexLabel?: string;
  label: string;
  description: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
  muted?: boolean;
}

function BriefListSection({
  indexLabel,
  label,
  description,
  items,
  onChange,
  placeholder,
  muted = false,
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
    <section
      className={`py-7 md:py-8 border-t ${
        muted ? 'border-dashed border-slate-300' : 'border-slate-200/90'
      } grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start`}
    >
      <div className="lg:col-span-4 space-y-1">
        <h2 className="text-[15.5px] font-semibold text-slate-900 flex items-baseline gap-2.5">
          {indexLabel && (
            <span className="font-mono text-xs font-bold text-indigo-700 tabular-nums">
              {indexLabel}
            </span>
          )}
          <span>{label}</span>
        </h2>
        <p className="text-xs text-slate-500 leading-relaxed">{description}</p>
      </div>

      <div className="lg:col-span-8 space-y-3 min-w-0">
        {items.length === 0 ? (
          <p className="text-sm italic text-slate-500 py-1">To be confirmed</p>
        ) : (
          <ul className="space-y-1.5">
            {items.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 group">
                <span
                  aria-hidden="true"
                  className="text-teal-600 select-none mt-2.5 text-xs leading-none shrink-0 font-bold"
                >
                  •
                </span>
                <input
                  type="text"
                  value={item}
                  onChange={(e) => updateEntry(idx, e.target.value)}
                  aria-label={`${label} item ${idx + 1}`}
                  className="flex-1 rounded-lg border border-transparent hover:border-slate-200 hover:bg-slate-50/75 focus:border-indigo-600 bg-transparent focus:bg-white px-2.5 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => removeEntry(idx)}
                  aria-label={`Remove ${label} item ${idx + 1}`}
                  className="p-1.5 mt-0.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg shrink-0 transition-colors"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center gap-2 pt-1">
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
            className="input-field flex-1 bg-[#f9fafc] px-3 py-1.5 text-sm focus:bg-white"
          />
          <button
            type="button"
            onClick={addEntry}
            disabled={!newEntry.trim()}
            className="btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
      </div>
    </section>
  );
}

const LIST_SECTIONS: Array<{
  key: ListFieldKey;
  indexLabel: string;
  label: string;
  description: string;
  placeholder: string;
}> = [
  {
    key: 'objectives',
    indexLabel: '02',
    label: 'Objectives',
    description: 'Goals explicitly stated by the client.',
    placeholder: 'Add a confirmed objective...',
  },
  {
    key: 'confirmedRequirements',
    indexLabel: '03',
    label: 'Confirmed requirements',
    description: 'Requirements backed directly by the original request.',
    placeholder: 'Add a confirmed requirement...',
  },
  {
    key: 'featuresAndFunctionality',
    indexLabel: '04',
    label: 'Features and functionality',
    description: 'Explicitly requested capabilities or user flows.',
    placeholder: 'Add a confirmed feature...',
  },
  {
    key: 'deliverables',
    indexLabel: '05',
    label: 'Deliverables',
    description: 'Expected outputs stated by the client.',
    placeholder: 'Add a deliverable...',
  },
  {
    key: 'technicalRequirements',
    indexLabel: '06',
    label: 'Technical requirements',
    description: 'Only technologies, integrations, or platforms explicitly stated.',
    placeholder: 'Add a technical requirement...',
  },
  {
    key: 'constraints',
    indexLabel: '07',
    label: 'Constraints',
    description: 'Budget limits, compliance needs, or operational restrictions stated.',
    placeholder: 'Add a constraint...',
  },
  {
    key: 'responsibilities',
    indexLabel: '09',
    label: 'Responsibilities',
    description: 'Confirmed ownership between client and delivery team.',
    placeholder: 'Add a responsibility...',
  },
  {
    key: 'unresolvedDecisions',
    indexLabel: '10',
    label: 'Unresolved decisions',
    description: 'Open items that must be clarified before signing off or starting build.',
    placeholder: 'Add an open decision...',
  },
];

export function ProjectBriefView({
  title,
  originalRequest,
  onChangeTitle,
  analysis,
  onUpdateBrief,
  onGoToHome,
}: ProjectBriefViewProps) {
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'docx' | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!exportMenuOpen) return;

    function handleMouseDown(event: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setExportMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen]);

  function showTemporaryStatus(message: string) {
    setExportStatus(message);
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      setExportStatus(null);
      statusTimerRef.current = null;
    }, 3000);
  }

  async function handleExport(format: 'pdf' | 'docx') {
    if (!analysis || exportingFormat) return;
    setExportMenuOpen(false);
    setExportError(null);
    setExportStatus(null);
    setExportingFormat(format);

    try {
      const { downloadReportPdf, downloadReportDocx } = await import('../lib/exportReport');
      const payload = {
        title,
        originalRequest,
        analysis,
      };
      if (format === 'pdf') {
        await downloadReportPdf(payload);
        showTemporaryStatus('PDF downloaded');
      } else {
        await downloadReportDocx(payload);
        showTemporaryStatus('Word document downloaded');
      }
    } catch (error) {
      console.error(`Failed to export ${format.toUpperCase()} report:`, error);
      setExportError(
        format === 'pdf'
          ? 'Could not generate the PDF report. Please try again.'
          : 'Could not generate the Word document. Please try again.'
      );
    } finally {
      setExportingFormat(null);
    }
  }
  if (!analysis) {
    return (
      <div className="max-w-4xl mx-auto px-5 py-12 md:px-10 space-y-5">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900">
          Editable Project Brief
        </h1>
        <div className="surface-card p-10 md:p-12 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
            <FileCheck2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">No project brief generated yet</h2>
            <p className="text-sm text-slate-600 max-w-md leading-relaxed">
              Analyse a client request first to generate an evidence-backed specification brief ready to edit and copy.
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

  const brief = analysis.projectBrief;
  const openQuestionsCount = analysis.clarificationQuestions.filter((q) => !q.resolved).length;

  function updateField<K extends keyof ProjectBrief>(key: K, value: ProjectBrief[K]) {
    onUpdateBrief({
      ...brief,
      [key]: value,
    });
  }

  return (
    <div className="max-w-6xl mx-auto px-5 py-8 md:px-10 md:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/90 pb-5">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-slate-900">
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

          <div ref={menuContainerRef} className="relative">
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => {
                setExportError(null);
                setExportMenuOpen((open) => !open);
              }}
              disabled={exportingFormat !== null}
              aria-haspopup="menu"
              aria-expanded={exportMenuOpen}
              className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {exportingFormat ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-700" aria-hidden="true" />
              ) : exportStatus ? (
                <Check className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
              )}
              <span>
                {exportingFormat === 'pdf'
                  ? 'Exporting PDF...'
                  : exportingFormat === 'docx'
                    ? 'Exporting Word...'
                    : 'Export Report'}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-150 ${
                  exportMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {exportMenuOpen && (
              <div
                role="menu"
                aria-label="Export Report formats"
                className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200/90 bg-white shadow-lg shadow-slate-900/10 py-1.5 z-30"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleExport('pdf')}
                  className="w-full px-3.5 py-2.5 text-left flex items-start gap-3 hover:bg-slate-50 focus:bg-slate-50 focus:outline-none transition-colors"
                >
                  <span className="mt-0.5 w-7 h-7 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center shrink-0">
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-slate-900">
                      Download as PDF (.pdf)
                    </span>
                    <span className="block text-[11px] text-slate-500 mt-0.5 leading-snug">
                      Formatted, multi-page report ready to share
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleExport('docx')}
                  className="w-full px-3.5 py-2.5 text-left flex items-start gap-3 hover:bg-slate-50 focus:bg-slate-50 focus:outline-none transition-colors"
                >
                  <span className="mt-0.5 w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-slate-900">
                      Download as Word document (.docx)
                    </span>
                    <span className="block text-[11px] text-slate-500 mt-0.5 leading-snug">
                      Editable document with headings and lists
                    </span>
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {exportStatus && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-teal-200/90 bg-teal-50/80 px-4 py-2.5 text-xs font-medium text-teal-900 flex items-center gap-2"
        >
          <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
          <span>{exportStatus}</span>
        </div>
      )}

      {exportError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200/90 bg-red-50/80 px-4 py-2.5 text-xs font-medium text-red-900 flex items-center gap-2"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-red-700 shrink-0" aria-hidden="true" />
          <span>{exportError}</span>
        </div>
      )}



      {/* Executive Specification Dossier */}
      <article className="surface-card overflow-hidden">
        {/* Deep Navy Specification Masthead */}
        <header className="on-dark masthead-surface relative">
          <div className="spectrum-rule" aria-hidden="true" />
          <div className="hero-grid-pattern px-6 py-7 md:px-11 md:py-9 space-y-3">
            <label
              htmlFor="brief-title-input"
              className="block text-[11px] font-semibold tracking-[0.08em] text-teal-300"
            >
              Project specification brief
            </label>
            <input
              id="brief-title-input"
              type="text"
              value={title}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="Untitled Project Brief"
              className="w-full text-2xl md:text-[30px] font-bold tracking-[-0.025em] text-white placeholder:text-slate-400 border border-transparent hover:border-white/20 focus:border-teal-300/70 rounded-lg px-2.5 py-1.5 -mx-2.5 bg-transparent focus:bg-white/[0.06] focus:outline-none transition-colors"
              style={{ fontFamily: 'var(--font-display)' }}
            />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300/95 tabular-nums pt-1">
              <span>{analysis.validationSummary.confirmedCount} Confirmed</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>{analysis.validationSummary.unclearCount} Unclear</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>{analysis.validationSummary.missingCount} Missing</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>{openQuestionsCount} open clarification questions</span>
              {analysis.outputLanguage && analysis.outputLanguage !== 'en' && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="text-teal-200 font-medium">
                    {getLanguageDisplayLabel(analysis.outputLanguage)}
                  </span>
                </>
              )}
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-400">Click any field below to edit</span>
            </div>
          </div>
        </header>

        {/* Two-column architectural specification body */}
        <div className="px-6 md:px-11">
          <section className="py-7 md:py-8 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start">
            <div className="lg:col-span-4 space-y-1">
              <label
                htmlFor="brief-overview"
                className="flex items-baseline gap-2.5 text-[15.5px] font-semibold text-slate-900"
              >
                <span className="font-mono text-xs font-bold text-indigo-700 tabular-nums">
                  01
                </span>
                <span>Project overview</span>
              </label>
              <p className="text-xs text-slate-500 leading-relaxed">
                Verified summary constructed strictly from confirmed source facts.
              </p>
            </div>
            <div className="lg:col-span-8">
              <textarea
                id="brief-overview"
                rows={4}
                value={brief.overview}
                onChange={(e) => updateField('overview', e.target.value)}
                placeholder="To be confirmed"
                className="input-field w-full bg-[#f9fafc] px-4 py-3 text-[14.5px] leading-[1.7] focus:bg-white resize-y"
              />
            </div>
          </section>

          {LIST_SECTIONS.slice(0, 6).map((section) => (
            <BriefListSection
              key={section.key}
              indexLabel={section.indexLabel}
              label={section.label}
              description={section.description}
              items={brief[section.key]}
              onChange={(next) => updateField(section.key, next)}
              placeholder={section.placeholder}
            />
          ))}

          <section className="py-7 md:py-8 border-t border-slate-200/90 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start">
            <div className="lg:col-span-4 space-y-1">
              <label
                htmlFor="brief-timeline"
                className="flex items-baseline gap-2.5 text-[15.5px] font-semibold text-slate-900"
              >
                <span className="font-mono text-xs font-bold text-indigo-700 tabular-nums">
                  08
                </span>
                <span>Timeline and deadlines</span>
              </label>
              <p className="text-xs text-slate-500 leading-relaxed">
                Explicit dates or schedules mentioned by the client. Use &ldquo;To be confirmed&rdquo; if none were given.
              </p>
            </div>
            <div className="lg:col-span-8">
              <textarea
                id="brief-timeline"
                rows={2}
                value={brief.timelineAndDeadlines}
                onChange={(e) => updateField('timelineAndDeadlines', e.target.value)}
                placeholder="To be confirmed"
                className="input-field w-full bg-[#f9fafc] px-4 py-2.5 text-sm leading-relaxed focus:bg-white resize-y"
              />
            </div>
          </section>

          {LIST_SECTIONS.slice(6).map((section) => (
            <BriefListSection
              key={section.key}
              indexLabel={section.indexLabel}
              label={section.label}
              description={section.description}
              items={brief[section.key]}
              onChange={(next) => updateField(section.key, next)}
              placeholder={section.placeholder}
            />
          ))}
        </div>

        {/* Addendum: Distinct Optional Suggestions */}
        <div className="px-6 md:px-11 bg-slate-50/85 border-t border-slate-200/90">
          <BriefListSection
            label="Optional suggestions (not confirmed)"
            description="Recommendations for discussion only. These were not requested by the client and are not part of the confirmed scope."
            items={brief.suggestions ?? []}
            onChange={(next) => updateField('suggestions', next)}
            placeholder="Add an optional suggestion to discuss with the client..."
            muted
          />
        </div>
      </article>
    </div>
  );
}
