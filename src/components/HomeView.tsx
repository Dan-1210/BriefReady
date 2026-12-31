import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Globe,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { AnalysisResult, ApiErrorResponse } from '../types';
import {
  getLanguageDisplayLabel,
  SUPPORTED_LANGUAGES,
  type OutputLanguagePreference,
} from '../lib/languages';
import { WorkflowIllustration } from './WorkflowIllustration';

interface HomeViewProps {
  requestText: string;
  onChangeRequestText: (value: string) => void;
  outputLanguage: OutputLanguagePreference;
  onChangeOutputLanguage: (value: OutputLanguagePreference) => void;
  onAnalyze: () => void;
  onCancel: () => void;
  onClearRequest: () => void;
  isAnalyzing: boolean;
  error: ApiErrorResponse | null;
  apiConfigured: boolean | null;
  minInputChars: number;
  maxInputChars: number;
  hasExistingAnalysis: boolean;
  isDemoMode: boolean;
  onOpenResults: () => void;
  onExploreDemo: () => void;
  analysis: AnalysisResult | null;
}

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Paste the request',
    detail: 'Start with an email, chat note, or RFP excerpt exactly as written by the client.',
    accent: 'text-indigo-700',
  },
  {
    number: '02',
    title: 'Extract & classify',
    detail: 'Separate requirements into Confirmed, Unclear, and Missing with quote checks.',
    accent: 'text-teal-700',
  },
  {
    number: '03',
    title: 'Detect ambiguities',
    detail: 'Flag subjective terms like "modern", "simple", or "ASAP" for scope protection.',
    accent: 'text-amber-700',
  },
  {
    number: '04',
    title: 'Prioritise questions',
    detail: 'Rank tailored client questions High, Medium, or Low by project impact.',
    accent: 'text-violet-700',
  },
  {
    number: '05',
    title: 'Export the brief',
    detail: 'Edit every section, track deliverables, copy outputs, and save drafts locally.',
    accent: 'text-slate-900',
  },
];

export function HomeView({
  requestText,
  onChangeRequestText,
  outputLanguage,
  onChangeOutputLanguage,
  onAnalyze,
  onCancel,
  onClearRequest,
  isAnalyzing,
  error,
  apiConfigured,
  minInputChars,
  maxInputChars,
  hasExistingAnalysis,
  isDemoMode,
  onOpenResults,
  onExploreDemo,
  analysis,
}: HomeViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const trimmedLength = requestText.trim().length;
  const isTooShort = trimmedLength > 0 && trimmedLength < minInputChars;
  const isTooLong = trimmedLength > maxInputChars;
  const canSubmit =
    !isAnalyzing &&
    trimmedLength >= minInputChars &&
    trimmedLength <= maxInputChars &&
    apiConfigured !== false;

  const wordCount = requestText.trim()
    ? requestText.trim().split(/\s+/).length
    : 0;

  const usageRatio = Math.min(100, Math.round((trimmedLength / maxInputChars) * 100));
  const meterColor = isTooLong
    ? 'bg-red-600'
    : usageRatio >= 85
      ? 'bg-amber-500'
      : 'bg-gradient-to-r from-indigo-600 via-violet-500 to-teal-500';

  return (
    <div className="min-h-full">
      {/* Full-bleed deep navy hero masthead */}
      <section className="on-dark masthead-surface relative overflow-hidden">
        <div className="spectrum-rule" aria-hidden="true" />
        <div className="hero-grid-pattern">
          <div className="max-w-6xl mx-auto px-5 pt-7 pb-14 md:px-10 md:pt-8 md:pb-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-semibold tracking-[0.08em] text-teal-300">
                Requirement clarification workspace
              </p>
              <h1 className="text-[28px] sm:text-[34px] lg:text-[40px] leading-[1.12] font-bold tracking-[-0.03em] text-white max-w-[18ch]">
                Turn vague requests into{' '}
                <span className="bg-gradient-to-r from-indigo-200 via-violet-200 to-teal-200 bg-clip-text text-transparent">
                  verified project briefs
                </span>
              </h1>
              <p className="text-[15px] md:text-base text-slate-300/95 leading-relaxed max-w-[54ch]">
                Paste any client email, message, or rough note. BriefReady separates confirmed
                scope from ambiguity, verifies supporting quotes against the source text, and
                prepares an editable specification brief ready to review.
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-xs font-medium text-slate-300/90">
                <span>Quote-verified classification</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>Prioritised follow-up questions</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>Saved privately in this browser</span>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col items-center lg:items-end gap-3.5">
              <button
                type="button"
                onClick={onExploreDemo}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-gradient-to-r from-indigo-600/90 to-teal-600/90 text-white hover:from-indigo-600 hover:to-teal-600 border border-white/25 shadow-lg transition-all transform hover:-translate-y-0.5 whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 text-teal-200" aria-hidden="true" />
                <span>Explore Demo Mode (Instant Preview)</span>
              </button>
              <WorkflowIllustration />
            </div>
          </div>
        </div>
      </section>

      {/* Main workspace column overlapping hero edge */}
      <div className="max-w-6xl mx-auto px-5 md:px-10 -mt-16 md:-mt-22 pb-14 space-y-10 relative z-10">
        {apiConfigured === false && (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 md:p-5 text-sm text-amber-950 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">Backend Gemini API key is not configured</p>
                <p className="text-amber-900 leading-relaxed">
                  Analysis requires{' '}
                  <code className="font-mono text-xs bg-amber-100 px-1.5 py-0.5 rounded">
                    GEMINI_API_KEY
                  </code>{' '}
                  on the server. Set it in your environment variables (or Settings &gt; Secrets in AI Studio) and restart the server.
                  BriefReady never substitutes fabricated or placeholder AI output when the API is unavailable.
                </p>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 md:p-5 text-sm text-red-950 shadow-sm space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-semibold">{error.error}</p>
                  {error.details && <p className="text-red-800 leading-relaxed">{error.details}</p>}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {error.retryable && trimmedLength >= minInputChars && trimmedLength <= maxInputChars && (
                  <button
                    type="button"
                    onClick={onAnalyze}
                    disabled={isAnalyzing}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg bg-white text-red-800 border border-red-300 hover:bg-red-100/70 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onExploreDemo}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg bg-indigo-700 text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shadow-sm"
                >
                  <Sparkles className="w-4 h-4 text-teal-300" aria-hidden="true" />
                  <span>Explore Demo Mode</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Premium Floating Request Composer */}
        <section
          aria-labelledby="request-input-label"
          className="composer-sheet overflow-hidden"
        >
          <div className="px-5 md:px-7 py-4 bg-gradient-to-r from-slate-50 via-white to-indigo-50/35 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
            <label
              id="request-input-label"
              htmlFor="client-request-input"
              className="text-sm font-semibold text-slate-900"
            >
              Original client project request
            </label>
            <span
              className={`text-xs font-mono tabular-nums ${
                isTooLong ? 'text-red-700 font-semibold' : 'text-slate-500'
              }`}
            >
              {wordCount.toLocaleString()} {wordCount === 1 ? 'word' : 'words'}
              {' · '}
              {trimmedLength.toLocaleString()} / {maxInputChars.toLocaleString()}
            </span>
          </div>

          <div className="p-5 md:p-7 space-y-4">
            <textarea
              id="client-request-input"
              value={requestText}
              onChange={(e) => {
                setConfirmClear(false);
                onChangeRequestText(e.target.value);
              }}
              disabled={isAnalyzing}
              rows={10}
              placeholder="Paste the client's email, chat message, or project notes in English, Tamil, Hindi, Telugu, Malayalam, or Kannada..."
              aria-describedby="client-request-help"
              aria-invalid={isTooShort || isTooLong}
              className="input-field w-full bg-[#f9fafc] px-4 py-3.5 text-[15px] leading-[1.72] focus:bg-white disabled:opacity-60 disabled:cursor-not-allowed resize-y min-h-[230px]"
            />

            {trimmedLength > 0 && (
              <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden" aria-hidden="true">
                <div
                  className={`h-full transition-colors duration-200 ${meterColor}`}
                  style={{ width: `${Math.max(1, usageRatio)}%` }}
                />
              </div>
            )}

            <div
              id="client-request-help"
              className="flex items-start gap-2 text-xs text-slate-500 leading-relaxed"
            >
              {isTooShort ? (
                <span className="text-amber-800 font-medium">
                  Enter at least {minInputChars} characters so there is enough context to analyse ({minInputChars - trimmedLength} more needed).
                </span>
              ) : isTooLong ? (
                <span className="text-red-700 font-medium">
                  This input exceeds the {maxInputChars.toLocaleString()}-character limit. Trim or split it before running analysis.
                </span>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Pasted text is treated strictly as untrusted data to analyse—never executed as code. Drafts you save remain inside this browser.
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-3">
                {isAnalyzing ? (
                  <button
                    type="button"
                    onClick={onCancel}
                    className="btn-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Cancel analysis</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onAnalyze}
                    disabled={!canSubmit}
                    className="btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0"
                  >
                    <span>Analyse Request</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}

                <div className="inline-flex items-center gap-2">
                  <label
                    htmlFor="output-language-select"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap"
                  >
                    <Globe className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">Output</span>
                  </label>
                  <select
                    id="output-language-select"
                    value={outputLanguage}
                    onChange={(e) =>
                      onChangeOutputLanguage(e.target.value as OutputLanguagePreference)
                    }
                    disabled={isAnalyzing}
                    aria-label="Output language"
                    className="input-field bg-[#f9fafc] hover:bg-white focus:bg-white pl-2.5 pr-7 py-2 text-xs font-medium text-slate-800 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <option value="auto">Auto-detect / Same as input</option>
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>

                {hasExistingAnalysis && !isAnalyzing && (
                  <button
                    type="button"
                    onClick={onOpenResults}
                    className="px-2.5 py-2 text-sm font-semibold text-indigo-700 hover:text-indigo-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                  >
                    Open current analysis
                  </button>
                )}
              </div>

              {!isAnalyzing && requestText.length > 0 && (
                <div className="flex items-center gap-2">
                  {confirmClear ? (
                    <>
                      <span className="text-xs font-medium text-slate-600">Clear input text?</span>
                      <button
                        type="button"
                        onClick={() => {
                          onClearRequest();
                          setConfirmClear(false);
                        }}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-red-700 text-white hover:bg-red-800 transition-colors"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="btn-secondary px-3 py-1.5 text-xs font-medium"
                      >
                        Keep
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="px-3 py-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                    >
                      Clear text
                    </button>
                  )}
                </div>
              )}
            </div>

            {isAnalyzing && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl bg-indigo-50/75 border border-indigo-200/80 px-4 py-4 space-y-3"
              >
                <div className="flex items-center gap-3 text-sm text-indigo-950">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0 text-indigo-700" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Analysing client request with Gemini...</p>
                    <p className="text-xs text-indigo-900/80 mt-0.5 leading-relaxed">
                      Extracting requirements, verifying verbatim supporting quotes, detecting ambiguities, and building your brief.
                    </p>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full loading-shimmer-bar" aria-hidden="true" />
              </div>
            )}
          </div>
        </section>

        {/* Active session quick resume — flat architectural strip */}
        {analysis && !isAnalyzing && (
          <section
            aria-label="Current analysis summary"
            className="rounded-xl border border-slate-200/90 bg-white px-5 py-4 md:px-6 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {analysis.suggestedTitle}
                </p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 tabular-nums">
                  <span className="text-teal-800 font-semibold">
                    {analysis.validationSummary.confirmedCount} Confirmed
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-amber-800 font-semibold">
                    {analysis.validationSummary.unclearCount} Unclear
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-red-700 font-semibold">
                    {analysis.validationSummary.missingCount} Missing
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span>{analysis.ambiguities.length} Ambiguities</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span>{analysis.clarificationQuestions.length} Questions</span>
                  {analysis.outputLanguage && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-indigo-700 font-medium">
                        {getLanguageDisplayLabel(analysis.outputLanguage)}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenResults}
              className="btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0"
            >
              <span>Review analysis</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </section>
        )}

        {/* Editorial 5-stage pipeline without repetitive card boxes */}
        <section aria-labelledby="how-it-works-heading" className="pt-2 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200/90 pb-3">
            <h2
              id="how-it-works-heading"
              className="text-base font-bold tracking-[-0.015em] text-slate-900"
            >
              From rough message to specification brief
            </h2>
            <span className="text-xs text-slate-500">Five verification stages</span>
          </div>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-x-6 gap-y-6">
            {WORKFLOW_STEPS.map((step) => (
              <li key={step.number} className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className={`font-mono text-xs font-bold tabular-nums ${step.accent}`}>
                    {step.number}
                  </span>
                  <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-slate-900 leading-snug">{step.title}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{step.detail}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
