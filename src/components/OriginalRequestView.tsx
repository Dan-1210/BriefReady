import { useMemo, useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import type { AnalysisResult } from '../types';
import { decodeHtmlEntities } from '../lib/text';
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
        ? 'bg-emerald-100 text-emerald-950 rounded px-0.5'
        : span.tone === 'unclear'
          ? 'bg-amber-100 text-amber-950 rounded px-0.5'
          : 'bg-blue-100 text-blue-950 underline decoration-blue-500/60 decoration-wavy underline-offset-2 rounded px-0.5';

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

  const displayRequest = useMemo(() => decodeHtmlEntities(requestText), [requestText]);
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
      <div className="max-w-4xl mx-auto px-6 py-12 md:px-10 space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900">Original Request</h1>
        <div className="rounded-lg border border-slate-200 bg-white p-8 space-y-4">
          <p className="text-sm text-slate-600">
            No client project request has been entered yet. Paste the original request on the New Analysis page to inspect it alongside your results.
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

  return (
    <div className="max-w-4xl mx-auto px-6 py-8 md:px-10 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Original Request
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span>{wordCount.toLocaleString()} {wordCount === 1 ? 'word' : 'words'}</span>
            <span aria-hidden="true">·</span>
            <span>{requestText.length.toLocaleString()} characters</span>
            <span aria-hidden="true">·</span>
            <span>Displayed strictly as plain text</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <CopyButton text={requestText} label="Copy request" />
          <button
            type="button"
            onClick={onGoToHome}
            className="px-3 py-1.5 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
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
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70"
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
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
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
            className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap shrink-0"
          >
            <span>View Requirement Analysis</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <article className="rounded-lg border border-slate-200 bg-white p-6 md:p-8">
        <div className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-800 max-w-[72ch]">
          {highlightedContent}
        </div>
      </article>

      {analysis && highlightMode === 'evidence' && (
        <p className="text-xs text-slate-500 flex flex-wrap items-center gap-3">
          <span>Legend:</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-emerald-100 border border-emerald-200 inline-block" aria-hidden="true" />
            <span>Confirmed evidence</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-amber-100 border border-amber-200 inline-block" aria-hidden="true" />
            <span>Unclear evidence</span>
          </span>
          <span>Exact substring matches from the source text are highlighted.</span>
        </p>
      )}
    </div>
  );
}
