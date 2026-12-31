import { useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, FileText } from 'lucide-react';
import type { AnalysisResult } from '../types';
import { decodeHtmlEntities } from '../lib/text';
import { getLanguageDisplayLabel } from '../lib/languages';
import { CopyButton } from './CopyButton';

interface OriginalRequestViewProps {
  requestText: string;
  analysis: AnalysisResult | null;
  onGoToHome: () => void;
  onGoToRequirements: () => void;
}

type HighlightMode = 'none' | 'evidence' | 'ambiguities';

interface HighlightSpan {
  start: number;
  end: number;
  label: string;
  tone: 'confirmed' | 'unclear' | 'ambiguity';
}

function buildHighlightedNodes(text: string, spans: HighlightSpan[]): ReactNode[] {
  if (spans.length === 0) return [text];

  const sorted = [...spans].sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: HighlightSpan[] = [];

  for (const span of sorted) {
    if (merged.length === 0) {
      merged.push(span);
      continue;
    }
    const last = merged[merged.length - 1];
    if (span.start < last.end) {
      continue;
    }
    merged.push(span);
  }

  const nodes: ReactNode[] = [];
  let cursor = 0;

  merged.forEach((span, idx) => {
    if (span.start > cursor) {
      nodes.push(text.slice(cursor, span.start));
    }
    const toneClass =
      span.tone === 'confirmed'
        ? 'bg-teal-100/90 text-teal-950 rounded px-1 py-0.5 ring-1 ring-teal-300/60'
        : span.tone === 'unclear'
          ? 'bg-amber-100/95 text-amber-950 rounded px-1 py-0.5 ring-1 ring-amber-300/70'
          : 'bg-violet-100/90 text-violet-950 underline decoration-violet-500/70 decoration-wavy underline-offset-2 rounded px-1 py-0.5';

    nodes.push(
      <mark key={`${span.start}-${idx}`} title={span.label} className={toneClass}>
        {text.slice(span.start, span.end)}
      </mark>
    );
    cursor = span.end;
  });

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }

  return nodes;
}

export function OriginalRequestView({
  requestText,
  analysis,
  onGoToHome,
  onGoToRequirements,
}: OriginalRequestViewProps) {
  const [highlightMode, setHighlightMode] = useState<HighlightMode>('evidence');

  const displayRequest = useMemo(
    () => decodeHtmlEntities(requestText).normalize('NFC'),
    [requestText]
  );
  const wordCount = displayRequest.trim() ? displayRequest.trim().split(/\s+/).length : 0;

  const highlightedContent = useMemo(() => {
    if (!displayRequest || !analysis || highlightMode === 'none') {
      return [displayRequest];
    }

    const lowerText = displayRequest.toLowerCase();
    const spans: HighlightSpan[] = [];

    if (highlightMode === 'evidence') {
      analysis.requirements.forEach((req) => {
        if (!req.evidence) return;
        const cleanQuote = decodeHtmlEntities(req.evidence)
          .normalize('NFC')
          .trim()
          .replace(/^["'\u201C\u201D\u2018\u2019]+|["'\u201C\u201D\u2018\u2019]+$/g, '');
        if (cleanQuote.length < 2) return;
        const idx = lowerText.indexOf(cleanQuote.toLowerCase());
        if (idx >= 0) {
          spans.push({
            start: idx,
            end: idx + cleanQuote.length,
            label: `${req.status}: ${decodeHtmlEntities(req.title)}`,
            tone: req.status === 'Confirmed' ? 'confirmed' : 'unclear',
          });
        }
      });
    } else if (highlightMode === 'ambiguities') {
      analysis.ambiguities.forEach((amb) => {
        const cleanPhrase = decodeHtmlEntities(amb.phrase)
          .normalize('NFC')
          .trim()
          .replace(/^["'\u201C\u201D\u2018\u2019]+|["'\u201C\u201D\u2018\u2019]+$/g, '');
        if (cleanPhrase.length < 2) return;
        const idx = lowerText.indexOf(cleanPhrase.toLowerCase());
        if (idx >= 0) {
          spans.push({
            start: idx,
            end: idx + cleanPhrase.length,
            label: `Ambiguous: ${decodeHtmlEntities(amb.whyAmbiguous)}`,
            tone: 'ambiguity',
          });
        }
      });
    }

    return buildHighlightedNodes(displayRequest, spans);
  }, [displayRequest, analysis, highlightMode]);

  if (!requestText.trim()) {
    return (
      <div className="max-w-4xl mx-auto px-5 py-12 md:px-10 space-y-5">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900">Original Request</h1>
        <div className="surface-card p-10 md:p-12 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
            <FileText className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">No source request yet</h2>
            <p className="text-sm text-slate-600 max-w-md leading-relaxed">
              Paste the client&apos;s message or project notes on the New Analysis page to inspect it alongside your evidence highlights.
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

  return (
    <div className="max-w-5xl mx-auto px-5 py-8 md:px-10 md:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/90 pb-5">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-slate-900">
            Original Request
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span>{wordCount.toLocaleString()} {wordCount === 1 ? 'word' : 'words'}</span>
            <span aria-hidden="true">·</span>
            <span>{requestText.length.toLocaleString()} characters</span>
            {analysis?.detectedLanguage && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-indigo-700 font-medium">
                  Detected: {getLanguageDisplayLabel(analysis.detectedLanguage)}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>Displayed strictly as plain text</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyButton text={requestText} label="Copy request" />
          <button
            type="button"
            onClick={onGoToHome}
            className="btn-secondary px-3.5 py-2 text-sm font-medium whitespace-nowrap shrink-0"
          >
            Edit &amp; re-analyse
          </button>
        </div>
      </div>

      {analysis && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Highlight mode"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/75"
          >
            {(
              [
                { id: 'none', label: 'Plain text' },
                { id: 'evidence', label: 'Highlight evidence' },
                { id: 'ambiguities', label: 'Highlight ambiguities' },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setHighlightMode(option.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                  highlightMode === option.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onGoToRequirements}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 hover:text-indigo-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            <span>View Requirement Analysis</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <article className="surface-card overflow-hidden">
        <div className="spectrum-rule" aria-hidden="true" />
        <div className="px-6 py-7 md:px-11 md:py-10">
          <div className="whitespace-pre-wrap break-words text-[15.5px] leading-[1.82] text-slate-800 max-w-[70ch]">
            {highlightedContent}
          </div>
        </div>
      </article>

      {analysis && highlightMode === 'evidence' && (
        <p className="text-xs text-slate-600 flex flex-wrap items-center gap-3.5">
          <span className="font-semibold text-slate-700">Legend:</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-teal-100 border border-teal-300 inline-block" aria-hidden="true" />
            <span>Confirmed evidence</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-amber-100 border border-amber-300 inline-block" aria-hidden="true" />
            <span>Unclear evidence</span>
          </span>
          <span className="text-slate-500">Exact substring matches from the source text are highlighted.</span>
        </p>
      )}

      {analysis && highlightMode === 'ambiguities' && (
        <p className="text-xs text-slate-600 flex flex-wrap items-center gap-3.5">
          <span className="font-semibold text-slate-700">Legend:</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-violet-100 border border-violet-300 inline-block" aria-hidden="true" />
            <span>Flagged ambiguous phrase</span>
          </span>
          <span className="text-slate-500">Hover over a highlighted phrase to inspect why it needs clarification.</span>
        </p>
      )}
    </div>
  );
}
