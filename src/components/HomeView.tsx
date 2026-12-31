import { useState } from 'react';
import { AlertCircle, ArrowRight, Loader2, RotateCcw, X } from 'lucide-react';
import type { AnalysisResult, ApiErrorResponse } from '../types';

interface HomeViewProps {
  requestText: string;
  onChangeRequestText: (value: string) => void;
  onAnalyze: () => void;
  onCancel: () => void;
  onClearRequest: () => void;
  isAnalyzing: boolean;
  error: ApiErrorResponse | null;
  apiConfigured: boolean | null;
  minInputChars: number;
  maxInputChars: number;
  hasExistingAnalysis: boolean;
  onOpenResults: () => void;
  analysis: AnalysisResult | null;
}

const WORKFLOW_STEPS = [
  {
    number: '1',
    title: 'Paste the request',
    detail: 'Start with an email, message, or rough project note as written by the client.',
  },
  {
    number: '2',
    title: 'Extract & classify',
    detail:
      'Gemini separates requirements into Confirmed, Unclear, and Missing items with exact quote verification.',
  },
  {
    number: '3',
    title: 'Detect ambiguities',
    detail:
      'Subjective expressions like "modern", "simple", or "ASAP" are flagged with the clarification needed.',
  },
  {
    number: '4',
    title: 'Prioritise questions',
    detail: 'Generate tailored questions ranked High, Medium, or Low by impact on scope, cost, or timeline.',
  },
  {
    number: '5',
    title: 'Review the brief & checklist',
    detail: 'Edit every field, track deliverables, copy outputs, and save drafts locally in this browser.',
  },
];

export function HomeView({
  requestText,
  onChangeRequestText,
  onAnalyze,
  onCancel,
  onClearRequest,
  isAnalyzing,
  error,
  apiConfigured,
  minInputChars,
  maxInputChars,
  hasExistingAnalysis,
  onOpenResults,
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

  return (
    <div className="max-w-4xl mx-auto px-6 py-8 md:px-10 md:py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900">
          Turn vague client requests into clear project briefs
        </h1>
        <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
          Paste a client message, email, or brief below. BriefReady extracts requirements, checks
          every supporting quote against the original text, flags ambiguities, and prepares an
          editable brief with prioritised follow-up questions.
        </p>
      </div>

      {apiConfigured === false && (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">Backend Gemini API key is not configured</p>
              <p className="text-amber-900 leading-relaxed">
                Analysis requires <code className="font-mono text-xs bg-amber-100 px-1.5 py-0.5 rounded">GEMINI_API_KEY</code> on the server. Set it in your environment variables (or Settings &gt; Secrets in AI Studio) and restart the server.
                BriefReady never substitutes fabricated or placeholder AI output when the API is unavailable.
              </p>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-950"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">{error.error}</p>
                {error.details && <p className="text-red-800">{error.details}</p>}
              </div>
            </div>
            {error.retryable && trimmedLength >= minInputChars && trimmedLength <= maxInputChars && (
              <button
                type="button"
                onClick={onAnalyze}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md bg-white text-red-800 border border-red-300 hover:bg-red-100 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          </div>
        </div>
      )}

      <section
        aria-labelledby="request-input-label"
        className="rounded-lg border border-slate-200 bg-white p-5 md:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label
            id="request-input-label"
            htmlFor="client-request-input"
            className="text-sm font-semibold text-slate-900"
          >
            Original client project request
          </label>
          <span
            className={`text-xs tabular-nums ${
              isTooLong ? 'text-red-700 font-medium' : 'text-slate-500'
            }`}
          >
            {wordCount.toLocaleString()} {wordCount === 1 ? 'word' : 'words'}
            {' · '}
            {trimmedLength.toLocaleString()} / {maxInputChars.toLocaleString()} characters
          </span>
        </div>

        <textarea
          id="client-request-input"
          value={requestText}
          onChange={(e) => {
            setConfirmClear(false);
            onChangeRequestText(e.target.value);
          }}
          disabled={isAnalyzing}
          rows={11}
          placeholder="Paste the client's email, chat message, RFP excerpt, or project notes here..."
          aria-describedby="client-request-help"
          aria-invalid={isTooShort || isTooLong}
          className="w-full rounded-md border border-slate-300 bg-slate-50/40 px-3.5 py-3 text-sm md:text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:opacity-60 disabled:cursor-not-allowed resize-y min-h-[220px]"
        />

        <div id="client-request-help" className="text-xs text-slate-500 leading-relaxed">
          {isTooShort ? (
            <span className="text-amber-800 font-medium">
              Enter at least {minInputChars} characters so there is enough context to analyse ({minInputChars - trimmedLength} more needed).
            </span>
          ) : isTooLong ? (
            <span className="text-red-700 font-medium">
              This input exceeds the {maxInputChars.toLocaleString()}-character limit. Trim or split it before running analysis.
            </span>
          ) : (
            'Pasted content is treated strictly as untrusted text to analyse—never executed as code. Drafts you save stay in this browser.'
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-3">
            {isAnalyzing ? (
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Cancel analysis</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onAnalyze}
                disabled={!canSubmit}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-blue-700 text-white hover:bg-blue-800 transition-colors disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                <span>Analyse Request</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            {hasExistingAnalysis && !isAnalyzing && (
              <button
                type="button"
                onClick={onOpenResults}
                className="px-3 py-2 text-sm font-medium text-blue-700 hover:text-blue-900 hover:underline transition-colors whitespace-nowrap shrink-0"
              >
                Open current analysis
              </button>
            )}
          </div>

          {!isAnalyzing && requestText.length > 0 && (
            <div className="flex items-center gap-2">
              {confirmClear ? (
                <>
                  <span className="text-xs text-slate-600">Clear input text?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearRequest();
                      setConfirmClear(false);
                    }}
                    className="px-2.5 py-1 text-xs font-medium rounded bg-red-700 text-white hover:bg-red-800 transition-colors"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-2.5 py-1 text-xs font-medium rounded border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    Keep
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="px-3 py-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors whitespace-nowrap shrink-0"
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
            className="flex items-center gap-3 rounded-md bg-blue-50 border border-blue-100 px-4 py-3 text-sm text-blue-900"
          >
            <Loader2 className="w-4 h-4 animate-spin shrink-0 text-blue-700" aria-hidden="true" />
            <div>
              <p className="font-medium">Analysing client request with Gemini...</p>
              <p className="text-xs text-blue-800 mt-0.5">
                Extracting requirements, checking verbatim supporting quotes, detecting ambiguities, and building your brief.
              </p>
            </div>
          </div>
        )}
      </section>

      {analysis && !isAnalyzing && (
        <section
          aria-label="Current analysis summary"
          className="rounded-lg border border-slate-200 bg-white px-5 py-4 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {analysis.suggestedTitle}
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 tabular-nums">
              <span className="text-emerald-700 font-medium">
                {analysis.validationSummary.confirmedCount} Confirmed
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-amber-700 font-medium">
                {analysis.validationSummary.unclearCount} Unclear
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-red-700 font-medium">
                {analysis.validationSummary.missingCount} Missing
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>{analysis.ambiguities.length} Ambiguities</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>{analysis.clarificationQuestions.length} Questions</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenResults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Review analysis</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>
      )}

      <section aria-labelledby="how-it-works-heading" className="pt-2 space-y-4">
        <h2 id="how-it-works-heading" className="text-sm font-semibold text-slate-900">
          How BriefReady works
        </h2>
        <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {WORKFLOW_STEPS.map((step) => (
            <li
              key={step.number}
              className="border-t border-slate-200 pt-3 space-y-1.5"
            >
              <span className="font-mono text-xs font-medium text-blue-700 tabular-nums">
                0{step.number}
              </span>
              <p className="text-sm font-semibold text-slate-900">{step.title}</p>
              <p className="text-xs text-slate-600 leading-relaxed">{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
