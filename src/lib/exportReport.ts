import { jsPDF } from 'jspdf';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { AnalysisResult, QuestionPriority, RequirementStatus } from '../types';
import {
  detectScriptLanguage,
  getCanvasFontStack,
  getDocxCsFont,
  getLanguageDisplayLabel,
  getRequiredIndicFontFamilies,
  hasIndicScript,
  type LanguageCode,
} from './languages';
import { decodeHtmlEntities } from './text';

export interface ExportReportInput {
  title: string;
  originalRequest: string;
  analysis: AnalysisResult;
  generatedAt?: Date;
}

const PRIORITY_RANK: Record<QuestionPriority, number> = { High: 0, Medium: 1, Low: 2 };

export function sanitizeReportFilename(
  title: string,
  ext: 'pdf' | 'docx',
  languageCode?: LanguageCode
): string {
  const base = (title.trim() || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  if (base) {
    return `briefready-${base}.${ext}`;
  }
  const langSuffix = languageCode && languageCode !== 'en' ? `${languageCode}-` : '';
  return `briefready-${langSuffix}project-brief.${ext}`;
}

function cleanText(value: string | null | undefined): string {
  if (!value) return '';
  return decodeHtmlEntities(value).replace(/\r\n/g, '\n').trim();
}

/**
 * jsPDF's built-in Helvetica font uses WinAnsi encoding. Normalize non-WinAnsi
 * Unicode punctuation/symbols so exported PDFs never contain garbled glyphs.
 */
function pdfSafeText(value: string | null | undefined): string {
  return cleanText(value)
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/[\u2713\u2714]/g, '[x]')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '');
}

function formatExportDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function filterNonEmpty(items: string[] | undefined): string[] {
  if (!items) return [];
  return items.map((item) => cleanText(item)).filter(Boolean);
}

function hasRealValue(value: string | null | undefined): boolean {
  const cleaned = cleanText(value);
  return cleaned.length > 0 && cleaned.toLowerCase() !== 'to be confirmed';
}

interface NormalizedReport {
  projectTitle: string;
  generatedDateLabel: string;
  originalRequest: string;
  overview: string;
  confirmedRequirements: AnalysisResult['requirements'];
  unclearRequirements: AnalysisResult['requirements'];
  missingRequirements: AnalysisResult['requirements'];
  ambiguities: AnalysisResult['ambiguities'];
  questions: AnalysisResult['clarificationQuestions'];
  scopeSections: Array<{ heading: string; items: string[] }>;
  timeline: string;
  optionalSuggestions: string[];
  deliverables: AnalysisResult['deliverablesChecklist'];
}

function normalizeReport(input: ExportReportInput): NormalizedReport {
  const { title, originalRequest, analysis, generatedAt = new Date() } = input;
  const projectTitle =
    cleanText(title) || cleanText(analysis.suggestedTitle) || 'Untitled Project Brief';

  const brief = analysis.projectBrief;
  const confirmedRequirements = analysis.requirements.filter((r) => r.status === 'Confirmed');
  const unclearRequirements = analysis.requirements.filter((r) => r.status === 'Unclear');
  const missingRequirements = analysis.requirements.filter((r) => r.status === 'Missing');
  const sortedQuestions = [...analysis.clarificationQuestions].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  );

  const scopeCandidates: Array<{ heading: string; items: string[] }> = [
    { heading: 'Objectives', items: filterNonEmpty(brief.objectives) },
    { heading: 'Confirmed Scope Requirements', items: filterNonEmpty(brief.confirmedRequirements) },
    { heading: 'Features and Functionality', items: filterNonEmpty(brief.featuresAndFunctionality) },
    { heading: 'Brief Deliverables', items: filterNonEmpty(brief.deliverables) },
    { heading: 'Technical Requirements', items: filterNonEmpty(brief.technicalRequirements) },
    { heading: 'Constraints', items: filterNonEmpty(brief.constraints) },
    { heading: 'Responsibilities', items: filterNonEmpty(brief.responsibilities) },
    { heading: 'Unresolved Decisions', items: filterNonEmpty(brief.unresolvedDecisions) },
  ];

  return {
    projectTitle,
    generatedDateLabel: formatExportDate(generatedAt),
    originalRequest: cleanText(originalRequest),
    overview: cleanText(brief.overview),
    confirmedRequirements,
    unclearRequirements,
    missingRequirements,
    ambiguities: analysis.ambiguities,
    questions: sortedQuestions,
    scopeSections: scopeCandidates.filter((section) => section.items.length > 0),
    timeline: hasRealValue(brief.timelineAndDeadlines) ? cleanText(brief.timelineAndDeadlines) : '',
    optionalSuggestions: filterNonEmpty(brief.suggestions),
    deliverables: analysis.deliverablesChecklist,
  };
}

function collectReportTextSample(report: NormalizedReport): string {
  const parts: string[] = [
    report.projectTitle,
    report.originalRequest,
    report.overview,
    report.timeline,
    ...report.confirmedRequirements.flatMap((r) => [r.title, r.detail, r.evidence ?? '']),
    ...report.unclearRequirements.flatMap((r) => [r.title, r.detail, r.evidence ?? '']),
    ...report.missingRequirements.flatMap((r) => [r.title, r.detail]),
    ...report.ambiguities.flatMap((a) => [a.phrase, a.whyAmbiguous, a.clarificationNeeded]),
    ...report.questions.flatMap((q) => [q.question, q.rationale, q.relatedItem ?? '', q.clientAnswer]),
    ...report.scopeSections.flatMap((s) => s.items),
    ...report.optionalSuggestions,
    ...report.deliverables.flatMap((d) => [d.title, d.description, d.evidence ?? '']),
  ];
  return parts.join(' ');
}

function resolveReportLanguage(analysis: AnalysisResult, sampleText: string): LanguageCode {
  if (analysis.outputLanguage && analysis.outputLanguage !== 'en') {
    return analysis.outputLanguage;
  }
  const scriptDetected = detectScriptLanguage(sampleText);
  if (scriptDetected !== 'en') {
    return scriptDetected;
  }
  return analysis.outputLanguage ?? analysis.detectedLanguage ?? 'en';
}

// ============================================================================
// PDF Generation (jsPDF — genuine vector text with multi-page auto-pagination)
// ============================================================================

const PDF_COLORS = {
  navy: [11, 17, 32] as const,
  ink: [15, 23, 42] as const,
  body: [51, 65, 85] as const,
  muted: [100, 116, 139] as const,
  line: [226, 232, 240] as const,
  subtleBg: [248, 250, 252] as const,
  indigo: [55, 48, 163] as const,
  teal: [15, 118, 110] as const,
  tealBg: [240, 253, 250] as const,
  amber: [180, 83, 9] as const,
  amberBg: [255, 251, 235] as const,
  crimson: [185, 28, 28] as const,
  violet: [109, 40, 217] as const,
  violetBg: [245, 243, 255] as const,
};

export function generateReportPdf(input: ExportReportInput): jsPDF {
  const report = normalizeReport(input);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 18;
  const contentWidth = pageWidth - marginX * 2;
  const topMargin = 20;
  const bottomLimit = pageHeight - 20;

  let y = 0;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = topMargin;
    }
  };

  const setColor = (rgb: readonly [number, number, number]) => {
    doc.setTextColor(rgb[0], rgb[1], rgb[2]);
  };

  const setFill = (rgb: readonly [number, number, number]) => {
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
  };

  const setDraw = (rgb: readonly [number, number, number]) => {
    doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
  };

  // --- Masthead Banner (Page 1) ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  const safeTitle = pdfSafeText(report.projectTitle);
  const titleLines: string[] = doc.splitTextToSize(safeTitle, contentWidth);
  const headerHeight = Math.max(46, 32 + titleLines.length * 8.5);

  setFill(PDF_COLORS.navy);
  doc.rect(0, 0, pageWidth, headerHeight, 'F');

  // Subtle spectrum bar below masthead (indigo -> violet -> teal)
  const third = pageWidth / 3;
  setFill([99, 102, 241]);
  doc.rect(0, headerHeight, third, 1.5, 'F');
  setFill([124, 58, 237]);
  doc.rect(third, headerHeight, third, 1.5, 'F');
  setFill([20, 184, 166]);
  doc.rect(third * 2, headerHeight, pageWidth - third * 2, 1.5, 'F');

  // Branding row
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(94, 234, 212);
  doc.text('BRIEFREADY', marginX, 13);
  const brandWidth = doc.getTextWidth('BRIEFREADY');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Project Specification Report  |  ${report.generatedDateLabel}`,
    marginX + brandWidth + 5,
    13
  );

  // Project Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  let titleY = 25;
  titleLines.forEach((line) => {
    doc.text(line, marginX, titleY);
    titleY += 8.2;
  });

  // Real summary strip inside header footer
  const openQuestions = report.questions.filter((q) => !q.resolved).length;
  const summaryParts = [
    `${report.confirmedRequirements.length} Confirmed`,
    `${report.unclearRequirements.length} Unclear`,
    `${report.missingRequirements.length} Missing`,
    `${report.ambiguities.length} Ambiguities`,
    `${openQuestions} Open Questions`,
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(summaryParts.join('  |  '), marginX, headerHeight - 6.5);

  y = headerHeight + 13;

  // --- Typography Helpers ---
  const drawSectionHeading = (label: string, accent: readonly [number, number, number] = PDF_COLORS.indigo) => {
    ensureSpace(16);
    y += 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    setColor(PDF_COLORS.ink);
    doc.text(pdfSafeText(label), marginX, y);
    y += 2.2;
    setDraw(accent);
    doc.setLineWidth(0.5);
    doc.line(marginX, y, marginX + 18, y);
    setDraw(PDF_COLORS.line);
    doc.setLineWidth(0.25);
    doc.line(marginX + 18, y, pageWidth - marginX, y);
    y += 6.2;
  };

  const drawSubHeading = (label: string, color: readonly [number, number, number] = PDF_COLORS.ink) => {
    ensureSpace(12);
    y += 1.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    setColor(color);
    doc.text(pdfSafeText(label), marginX, y);
    y += 5;
  };

  const writeParagraph = (
    text: string,
    opts?: {
      fontSize?: number;
      lineHeight?: number;
      color?: readonly [number, number, number];
      bold?: boolean;
      indent?: number;
      spaceAfter?: number;
      maxWidth?: number;
    }
  ) => {
    const fontSize = opts?.fontSize ?? 9.5;
    const lineHeight = opts?.lineHeight ?? 4.7;
    const indent = opts?.indent ?? 0;
    const maxWidth = opts?.maxWidth ?? contentWidth - indent;
    doc.setFont('helvetica', opts?.bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    setColor(opts?.color ?? PDF_COLORS.body);

    const paragraphs = pdfSafeText(text).split('\n');
    paragraphs.forEach((para) => {
      const trimmed = para.trim();
      if (!trimmed) {
        y += lineHeight * 0.6;
        return;
      }
      const lines: string[] = doc.splitTextToSize(trimmed, maxWidth);
      lines.forEach((line) => {
        ensureSpace(lineHeight + 1);
        doc.text(line, marginX + indent, y);
        y += lineHeight;
      });
    });

    if (opts?.spaceAfter) {
      y += opts.spaceAfter;
    }
  };

  const writeBulletList = (items: string[]) => {
    const lineHeight = 4.6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    setColor(PDF_COLORS.body);

    items.forEach((item) => {
      const lines: string[] = doc.splitTextToSize(pdfSafeText(item), contentWidth - 6);
      ensureSpace(Math.min(lines.length, 2) * lineHeight + 1);
      doc.text('-', marginX + 1.5, y);
      lines.forEach((line) => {
        ensureSpace(lineHeight + 1);
        doc.text(line, marginX + 5.5, y);
        y += lineHeight;
      });
      y += 0.8;
    });
    y += 2;
  };

  const writeCalloutBox = (
    text: string,
    bg: readonly [number, number, number],
    border: readonly [number, number, number],
    textColor: readonly [number, number, number]
  ) => {
    const padX = 4;
    const padY = 3.5;
    const lineHeight = 4.6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const rawParagraphs = pdfSafeText(text).split('\n');
    const allLines: string[] = [];
    rawParagraphs.forEach((p, idx) => {
      const trimmed = p.trim();
      if (!trimmed) {
        if (idx > 0 && idx < rawParagraphs.length - 1) allLines.push('');
        return;
      }
      const wrapped: string[] = doc.splitTextToSize(trimmed, contentWidth - padX * 2);
      allLines.push(...wrapped);
    });

    // Chunk box across pages if text is very long so nothing ever clips
    let lineIdx = 0;
    while (lineIdx < allLines.length) {
      const available = bottomLimit - y;
      if (available < 16) {
        doc.addPage();
        y = topMargin;
      }
      const maxLinesHere = Math.max(
        1,
        Math.floor((bottomLimit - y - padY * 2) / lineHeight)
      );
      const chunk = allLines.slice(lineIdx, lineIdx + maxLinesHere);
      const boxHeight = chunk.length * lineHeight + padY * 2;

      setFill(bg);
      setDraw(border);
      doc.setLineWidth(0.25);
      doc.roundedRect(marginX, y, contentWidth, boxHeight, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      setColor(textColor);
      let lineY = y + padY + 3.2;
      chunk.forEach((line) => {
        if (line) doc.text(line, marginX + padX, lineY);
        lineY += lineHeight;
      });

      y += boxHeight + 4;
      lineIdx += chunk.length;
    }
  };

  // --- 1. Project Overview ---
  if (report.overview) {
    drawSectionHeading('Project Overview', PDF_COLORS.indigo);
    writeParagraph(report.overview, { fontSize: 9.8, lineHeight: 5, spaceAfter: 4 });
  }

  // --- 2. Original Client Request ---
  if (report.originalRequest) {
    drawSectionHeading('Original Client Request', PDF_COLORS.indigo);
    writeCalloutBox(report.originalRequest, PDF_COLORS.subtleBg, PDF_COLORS.line, PDF_COLORS.body);
  }

  // --- 3. Requirements Breakdown ---
  const renderRequirementGroup = (
    heading: string,
    items: AnalysisResult['requirements'],
    color: readonly [number, number, number],
    includeEvidence: boolean
  ) => {
    if (items.length === 0) return;
    drawSubHeading(`${heading} (${items.length})`, color);
    items.forEach((req) => {
      ensureSpace(14);
      const titleText = `${req.title}  [${req.category}]${req.needsReview ? '  (Needs review)' : ''}`;
      writeParagraph(titleText, { fontSize: 9.6, lineHeight: 4.6, color: PDF_COLORS.ink, bold: true });
      writeParagraph(req.detail, {
        fontSize: 9.2,
        lineHeight: 4.4,
        color: PDF_COLORS.body,
        indent: 2,
      });
      if (includeEvidence && req.evidence) {
        const matchLabel = req.evidenceVerified ? 'Matched in source' : 'Unverified quote';
        writeParagraph(`Evidence (${matchLabel}): "${req.evidence}"`, {
          fontSize: 8.6,
          lineHeight: 4.1,
          color: PDF_COLORS.muted,
          indent: 2,
        });
      }
      y += 2.6;
    });
    y += 1.5;
  };

  if (
    report.confirmedRequirements.length > 0 ||
    report.unclearRequirements.length > 0 ||
    report.missingRequirements.length > 0
  ) {
    drawSectionHeading('Requirements Analysis', PDF_COLORS.teal);
    renderRequirementGroup(
      'Confirmed Requirements',
      report.confirmedRequirements,
      PDF_COLORS.teal,
      true
    );
    renderRequirementGroup(
      'Unclear Requirements',
      report.unclearRequirements,
      PDF_COLORS.amber,
      true
    );
    renderRequirementGroup(
      'Missing Requirements',
      report.missingRequirements,
      PDF_COLORS.crimson,
      false
    );
  }

  // --- 4. Ambiguities ---
  if (report.ambiguities.length > 0) {
    drawSectionHeading('Detected Ambiguities', PDF_COLORS.violet);
    report.ambiguities.forEach((amb, idx) => {
      ensureSpace(16);
      writeParagraph(`${idx + 1}. "${amb.phrase}"`, {
        fontSize: 9.6,
        lineHeight: 4.6,
        color: PDF_COLORS.violet,
        bold: true,
      });
      writeParagraph(`Issue: ${amb.whyAmbiguous}`, {
        fontSize: 9.1,
        lineHeight: 4.3,
        color: PDF_COLORS.body,
        indent: 3,
      });
      writeParagraph(`Clarification needed: ${amb.clarificationNeeded}`, {
        fontSize: 9.1,
        lineHeight: 4.3,
        color: PDF_COLORS.ink,
        indent: 3,
        spaceAfter: 2.5,
      });
    });
  }

  // --- 5. Clarification Questions ---
  if (report.questions.length > 0) {
    drawSectionHeading('Clarification Questions', PDF_COLORS.indigo);
    report.questions.forEach((q, idx) => {
      ensureSpace(16);
      const statusLabel = q.resolved ? '[Resolved]' : '[Open]';
      const meta = `${statusLabel} ${q.priority} priority  |  Impact: ${q.impactArea}${
        q.relatedItem ? `  |  Related: ${q.relatedItem}` : ''
      }`;
      const priorityColor =
        q.priority === 'High'
          ? PDF_COLORS.crimson
          : q.priority === 'Medium'
            ? PDF_COLORS.amber
            : PDF_COLORS.muted;

      writeParagraph(meta, {
        fontSize: 8.2,
        lineHeight: 3.9,
        color: q.resolved ? PDF_COLORS.teal : priorityColor,
        bold: true,
      });
      writeParagraph(`${idx + 1}. ${q.question}`, {
        fontSize: 9.6,
        lineHeight: 4.6,
        color: PDF_COLORS.ink,
        bold: true,
      });
      if (q.rationale) {
        writeParagraph(`Why it matters: ${q.rationale}`, {
          fontSize: 9,
          lineHeight: 4.2,
          color: PDF_COLORS.body,
          indent: 3,
        });
      }
      if (q.clientAnswer.trim()) {
        writeParagraph(`Client answer: ${q.clientAnswer.trim()}`, {
          fontSize: 9,
          lineHeight: 4.2,
          color: PDF_COLORS.teal,
          indent: 3,
        });
      }
      y += 2.8;
    });
  }

  // --- 6. Project Scope ---
  if (report.scopeSections.length > 0 || report.timeline || report.optionalSuggestions.length > 0) {
    drawSectionHeading('Project Scope & Specification', PDF_COLORS.indigo);
    report.scopeSections.forEach((section) => {
      drawSubHeading(section.heading, PDF_COLORS.ink);
      writeBulletList(section.items);
    });
    if (report.timeline) {
      drawSubHeading('Timeline and Deadlines', PDF_COLORS.ink);
      writeParagraph(report.timeline, { fontSize: 9.4, lineHeight: 4.6, spaceAfter: 3 });
    }
    if (report.optionalSuggestions.length > 0) {
      drawSubHeading('Optional Suggestions (Not Confirmed)', PDF_COLORS.muted);
      writeBulletList(report.optionalSuggestions);
    }
  }

  // --- 7. Deliverables Checklist ---
  if (report.deliverables.length > 0) {
    drawSectionHeading('Deliverables Checklist', PDF_COLORS.teal);
    report.deliverables.forEach((item) => {
      ensureSpace(14);
      const mark = item.completed ? '[x]' : '[ ]';
      const statusLabel = item.status === 'Confirmed' ? 'Confirmed' : 'Requires clarification';
      writeParagraph(`${mark}  ${item.title}  (${statusLabel})`, {
        fontSize: 9.6,
        lineHeight: 4.6,
        color: PDF_COLORS.ink,
        bold: true,
      });
      if (item.description) {
        writeParagraph(item.description, {
          fontSize: 9.1,
          lineHeight: 4.3,
          color: PDF_COLORS.body,
          indent: 5,
        });
      }
      if (item.evidence) {
        writeParagraph(`Source quote: "${item.evidence}"`, {
          fontSize: 8.5,
          lineHeight: 4,
          color: PDF_COLORS.muted,
          indent: 5,
        });
      }
      y += 2.4;
    });
  }

  // --- Repeating Page Footers (Page X of Y) ---
  const totalPages = doc.getNumberOfPages();
  const footerTitle = pdfSafeText(report.projectTitle).slice(0, 68);
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    setDraw(PDF_COLORS.line);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    setColor(PDF_COLORS.muted);
    doc.text(`BriefReady  |  ${footerTitle}`, marginX, pageHeight - 8.5);
    doc.text(`Page ${page} of ${totalPages}`, pageWidth - marginX, pageHeight - 8.5, {
      align: 'right',
    });
  }

  return doc;
}

function rgbCss(rgb: readonly [number, number, number]): string {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

function splitGraphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  const paragraphs = cleanText(text).split('\n');

  for (const rawPara of paragraphs) {
    const para = rawPara.trim();
    if (!para) {
      lines.push('');
      continue;
    }

    const words = para.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
        continue;
      }

      if (currentLine) {
        lines.push(currentLine);
        currentLine = '';
      }

      // If a single word/URL is wider than maxWidth, break safely on grapheme boundaries
      if (ctx.measureText(word).width <= maxWidth) {
        currentLine = word;
      } else {
        let piece = '';
        for (const grapheme of splitGraphemes(word)) {
          const nextPiece = piece + grapheme;
          if (piece && ctx.measureText(nextPiece).width > maxWidth) {
            lines.push(piece);
            piece = grapheme;
          } else {
            piece = nextPiece;
          }
        }
        currentLine = piece;
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }
  }

  return lines.length > 0 ? lines : [''];
}

async function ensureIndicFontsLoaded(sampleText: string, language: LanguageCode): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;

  const fontFamilies = new Set<string>(getRequiredIndicFontFamilies(sampleText));
  const langStack = getCanvasFontStack(language, sampleText);
  for (const part of langStack.split(',')) {
    const cleaned = part.trim();
    if (cleaned.startsWith('"Noto Sans ')) {
      fontFamilies.add(cleaned);
    }
  }

  const loadPromises: Array<Promise<unknown>> = [document.fonts.ready];
  for (const family of fontFamilies) {
    loadPromises.push(document.fonts.load(`400 16px ${family}`, sampleText.slice(0, 64)));
    loadPromises.push(document.fonts.load(`700 16px ${family}`, sampleText.slice(0, 64)));
  }

  await Promise.race([
    Promise.allSettled(loadPromises),
    new Promise((resolve) => window.setTimeout(resolve, 4000)),
  ]);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Browser-shaped A4 Canvas PDF renderer for Tamil, Hindi, Telugu, Malayalam, and Kannada.
 * Uses the browser's native OpenType/HarfBuzz shaper so vowel signs (matras) and conjunct
 * ligatures render accurately with zero missing glyphs or broken character ordering.
 */
async function generateShapedUnicodePdf(input: ExportReportInput): Promise<jsPDF> {
  const report = normalizeReport(input);
  const sampleText = collectReportTextSample(report);
  const language = resolveReportLanguage(input.analysis, sampleText);
  await ensureIndicFontsLoaded(sampleText, language);

  const fontStack = getCanvasFontStack(language, sampleText);
  const SCALE = 2; // 192 DPI crisp A4 output
  const PAGE_W = 794;
  const PAGE_H = 1123;
  const MARGIN_X = 64;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;
  const TOP_MARGIN = 64;
  const BOTTOM_LIMIT = PAGE_H - 72;

  const pages: HTMLCanvasElement[] = [];
  let canvas = document.createElement('canvas');
  const initialCtx = canvas.getContext('2d');
  if (!initialCtx) {
    throw new Error('Could not initialize canvas context for Unicode PDF export.');
  }
  let ctx: CanvasRenderingContext2D = initialCtx;

  const startNewPage = () => {
    canvas = document.createElement('canvas');
    canvas.width = PAGE_W * SCALE;
    canvas.height = PAGE_H * SCALE;
    const nextCtx = canvas.getContext('2d');
    if (!nextCtx) {
      throw new Error('Could not initialize canvas page for Unicode PDF export.');
    }
    ctx = nextCtx;
    ctx.scale(SCALE, SCALE);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.textBaseline = 'top';
    pages.push(canvas);
  };

  let y = 0;

  const setFont = (sizePx: number, weight: '400' | '600' | '700' = '400') => {
    ctx.font = `${weight} ${sizePx}px ${fontStack}`;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > BOTTOM_LIMIT) {
      startNewPage();
      y = TOP_MARGIN;
    }
  };

  // Page 1 Masthead
  startNewPage();
  setFont(27, '700');
  const titleLines = wrapCanvasText(ctx, report.projectTitle, CONTENT_W);
  const titleLineHeight = 38;
  const headerHeight = Math.max(168, 114 + titleLines.length * titleLineHeight);

  ctx.fillStyle = rgbCss(PDF_COLORS.navy);
  ctx.fillRect(0, 0, PAGE_W, headerHeight);

  const third = PAGE_W / 3;
  ctx.fillStyle = '#6366f1';
  ctx.fillRect(0, headerHeight, third, 5);
  ctx.fillStyle = '#7c3aed';
  ctx.fillRect(third, headerHeight, third, 5);
  ctx.fillStyle = '#14b8a6';
  ctx.fillRect(third * 2, headerHeight, PAGE_W - third * 2, 5);

  setFont(12.5, '700');
  ctx.fillStyle = '#5eead4';
  ctx.fillText('BRIEFREADY', MARGIN_X, 34);
  const brandW = ctx.measureText('BRIEFREADY').width;

  setFont(11.5, '400');
  ctx.fillStyle = '#cbd5e1';
  const headerMeta =
    language !== 'en'
      ? `Project Specification Report  |  ${report.generatedDateLabel}  |  ${getLanguageDisplayLabel(language)}`
      : `Project Specification Report  |  ${report.generatedDateLabel}`;
  ctx.fillText(headerMeta, MARGIN_X + brandW + 18, 35);

  setFont(27, '700');
  ctx.fillStyle = '#ffffff';
  let titleY = 68;
  for (const line of titleLines) {
    ctx.fillText(line, MARGIN_X, titleY);
    titleY += titleLineHeight;
  }

  const openQuestions = report.questions.filter((q) => !q.resolved).length;
  const summaryParts = [
    `${report.confirmedRequirements.length} Confirmed`,
    `${report.unclearRequirements.length} Unclear`,
    `${report.missingRequirements.length} Missing`,
    `${report.ambiguities.length} Ambiguities`,
    `${openQuestions} Open Questions`,
  ];
  setFont(11.5, '400');
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(summaryParts.join('  |  '), MARGIN_X, headerHeight - 28);

  y = headerHeight + 36;

  const drawSectionHeading = (label: string, accent: readonly [number, number, number]) => {
    ensureSpace(56);
    y += 10;
    setFont(17, '700');
    ctx.fillStyle = rgbCss(PDF_COLORS.ink);
    ctx.fillText(label, MARGIN_X, y);
    y += 28;
    ctx.fillStyle = rgbCss(accent);
    ctx.fillRect(MARGIN_X, y, 66, 2);
    ctx.fillStyle = rgbCss(PDF_COLORS.line);
    ctx.fillRect(MARGIN_X + 66, y + 0.5, CONTENT_W - 66, 1);
    y += 18;
  };

  const drawSubHeading = (label: string, color: readonly [number, number, number]) => {
    ensureSpace(38);
    y += 6;
    setFont(14, '700');
    ctx.fillStyle = rgbCss(color);
    ctx.fillText(label, MARGIN_X, y);
    y += 24;
  };

  const writeParagraph = (
    text: string,
    opts?: {
      size?: number;
      lineHeight?: number;
      color?: readonly [number, number, number];
      weight?: '400' | '600' | '700';
      indent?: number;
      spaceAfter?: number;
    }
  ) => {
    const size = opts?.size ?? 12.5;
    const lineHeight = opts?.lineHeight ?? 21;
    const indent = opts?.indent ?? 0;
    setFont(size, opts?.weight ?? '400');
    ctx.fillStyle = rgbCss(opts?.color ?? PDF_COLORS.body);
    const lines = wrapCanvasText(ctx, text, CONTENT_W - indent);
    for (const line of lines) {
      if (!line) {
        y += lineHeight * 0.55;
        continue;
      }
      ensureSpace(lineHeight + 4);
      ctx.fillText(line, MARGIN_X + indent, y);
      y += lineHeight;
    }
    if (opts?.spaceAfter) y += opts.spaceAfter;
  };

  const writeBulletList = (items: string[]) => {
    const lineHeight = 20.5;
    setFont(12.5, '400');
    for (const item of items) {
      const lines = wrapCanvasText(ctx, item, CONTENT_W - 22);
      ensureSpace(Math.min(lines.length, 2) * lineHeight + 6);
      ctx.fillStyle = rgbCss(PDF_COLORS.teal);
      ctx.fillText('•', MARGIN_X + 4, y);
      ctx.fillStyle = rgbCss(PDF_COLORS.body);
      for (const line of lines) {
        ensureSpace(lineHeight + 4);
        ctx.fillText(line, MARGIN_X + 20, y);
        y += lineHeight;
      }
      y += 4;
    }
    y += 8;
  };

  const writeCalloutBox = (
    text: string,
    bg: readonly [number, number, number],
    border: readonly [number, number, number],
    textColor: readonly [number, number, number]
  ) => {
    const padX = 16;
    const padY = 14;
    const lineHeight = 20.5;
    setFont(12, '400');
    const allLines = wrapCanvasText(ctx, text, CONTENT_W - padX * 2);

    let lineIdx = 0;
    while (lineIdx < allLines.length) {
      if (BOTTOM_LIMIT - y < 56) {
        startNewPage();
        y = TOP_MARGIN;
      }
      const maxLinesHere = Math.max(
        1,
        Math.floor((BOTTOM_LIMIT - y - padY * 2) / lineHeight)
      );
      const chunk = allLines.slice(lineIdx, lineIdx + maxLinesHere);
      const boxHeight = chunk.length * lineHeight + padY * 2;

      drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, boxHeight, 7);
      ctx.fillStyle = rgbCss(bg);
      ctx.fill();
      ctx.strokeStyle = rgbCss(border);
      ctx.lineWidth = 1;
      ctx.stroke();

      setFont(12, '400');
      ctx.fillStyle = rgbCss(textColor);
      let lineY = y + padY;
      for (const line of chunk) {
        if (line) ctx.fillText(line, MARGIN_X + padX, lineY);
        lineY += lineHeight;
      }

      y += boxHeight + 16;
      lineIdx += chunk.length;
    }
  };

  if (report.overview) {
    drawSectionHeading('Project Overview', PDF_COLORS.indigo);
    writeParagraph(report.overview, { size: 13, lineHeight: 22, spaceAfter: 12 });
  }

  if (report.originalRequest) {
    drawSectionHeading('Original Client Request', PDF_COLORS.indigo);
    writeCalloutBox(report.originalRequest, PDF_COLORS.subtleBg, PDF_COLORS.line, PDF_COLORS.body);
  }

  const renderReqGroup = (
    heading: string,
    items: AnalysisResult['requirements'],
    color: readonly [number, number, number],
    includeEvidence: boolean
  ) => {
    if (items.length === 0) return;
    drawSubHeading(`${heading} (${items.length})`, color);
    for (const req of items) {
      ensureSpace(46);
      writeParagraph(
        `${cleanText(req.title)}  [${cleanText(req.category)}]${req.needsReview ? '  (Needs review)' : ''}`,
        { size: 12.8, lineHeight: 20, color: PDF_COLORS.ink, weight: '700' }
      );
      writeParagraph(req.detail, {
        size: 12.2,
        lineHeight: 19.5,
        color: PDF_COLORS.body,
        indent: 10,
      });
      if (includeEvidence && req.evidence) {
        const matchLabel = req.evidenceVerified ? 'Matched in source' : 'Unverified quote';
        writeParagraph(`Evidence (${matchLabel}): "${cleanText(req.evidence)}"`, {
          size: 11.4,
          lineHeight: 18.5,
          color: PDF_COLORS.muted,
          indent: 10,
        });
      }
      y += 10;
    }
    y += 4;
  };

  if (
    report.confirmedRequirements.length > 0 ||
    report.unclearRequirements.length > 0 ||
    report.missingRequirements.length > 0
  ) {
    drawSectionHeading('Requirements Analysis', PDF_COLORS.teal);
    renderReqGroup('Confirmed Requirements', report.confirmedRequirements, PDF_COLORS.teal, true);
    renderReqGroup('Unclear Requirements', report.unclearRequirements, PDF_COLORS.amber, true);
    renderReqGroup('Missing Requirements', report.missingRequirements, PDF_COLORS.crimson, false);
  }

  if (report.ambiguities.length > 0) {
    drawSectionHeading('Detected Ambiguities', PDF_COLORS.violet);
    report.ambiguities.forEach((amb, idx) => {
      ensureSpace(48);
      writeParagraph(`${idx + 1}. "${cleanText(amb.phrase)}"`, {
        size: 12.8,
        lineHeight: 20,
        color: PDF_COLORS.violet,
        weight: '700',
      });
      writeParagraph(`Issue: ${cleanText(amb.whyAmbiguous)}`, {
        size: 12.2,
        lineHeight: 19.5,
        color: PDF_COLORS.body,
        indent: 12,
      });
      writeParagraph(`Clarification needed: ${cleanText(amb.clarificationNeeded)}`, {
        size: 12.2,
        lineHeight: 19.5,
        color: PDF_COLORS.ink,
        indent: 12,
        spaceAfter: 10,
      });
    });
  }

  if (report.questions.length > 0) {
    drawSectionHeading('Clarification Questions', PDF_COLORS.indigo);
    report.questions.forEach((q, idx) => {
      ensureSpace(50);
      const statusLabel = q.resolved ? '[Resolved]' : '[Open]';
      const meta = `${statusLabel} ${q.priority} priority  |  Impact: ${q.impactArea}${
        q.relatedItem ? `  |  Related: ${cleanText(q.relatedItem)}` : ''
      }`;
      const pColor = q.resolved
        ? PDF_COLORS.teal
        : q.priority === 'High'
          ? PDF_COLORS.crimson
          : q.priority === 'Medium'
            ? PDF_COLORS.amber
            : PDF_COLORS.muted;

      writeParagraph(meta, { size: 10.8, lineHeight: 17, color: pColor, weight: '700' });
      writeParagraph(`${idx + 1}. ${cleanText(q.question)}`, {
        size: 12.8,
        lineHeight: 20.5,
        color: PDF_COLORS.ink,
        weight: '700',
      });
      if (q.rationale) {
        writeParagraph(`Why it matters: ${cleanText(q.rationale)}`, {
          size: 12,
          lineHeight: 19,
          color: PDF_COLORS.body,
          indent: 12,
        });
      }
      if (q.clientAnswer.trim()) {
        writeParagraph(`Client answer: ${cleanText(q.clientAnswer)}`, {
          size: 12,
          lineHeight: 19,
          color: PDF_COLORS.teal,
          indent: 12,
        });
      }
      y += 10;
    });
  }

  if (report.scopeSections.length > 0 || report.timeline || report.optionalSuggestions.length > 0) {
    drawSectionHeading('Project Scope & Specification', PDF_COLORS.indigo);
    for (const section of report.scopeSections) {
      drawSubHeading(section.heading, PDF_COLORS.ink);
      writeBulletList(section.items);
    }
    if (report.timeline) {
      drawSubHeading('Timeline and Deadlines', PDF_COLORS.ink);
      writeParagraph(report.timeline, { size: 12.5, lineHeight: 20.5, spaceAfter: 10 });
    }
    if (report.optionalSuggestions.length > 0) {
      drawSubHeading('Optional Suggestions (Not Confirmed)', PDF_COLORS.muted);
      writeBulletList(report.optionalSuggestions);
    }
  }

  if (report.deliverables.length > 0) {
    drawSectionHeading('Deliverables Checklist', PDF_COLORS.teal);
    for (const item of report.deliverables) {
      ensureSpace(44);
      const mark = item.completed ? '☑' : '☐';
      const statusLabel = item.status === 'Confirmed' ? 'Confirmed' : 'Requires clarification';
      writeParagraph(`${mark}  ${cleanText(item.title)}  (${statusLabel})`, {
        size: 12.8,
        lineHeight: 20.5,
        color: PDF_COLORS.ink,
        weight: '700',
      });
      if (item.description) {
        writeParagraph(item.description, {
          size: 12.1,
          lineHeight: 19.2,
          color: PDF_COLORS.body,
          indent: 18,
        });
      }
      if (item.evidence) {
        writeParagraph(`Source quote: "${cleanText(item.evidence)}"`, {
          size: 11.4,
          lineHeight: 18.2,
          color: PDF_COLORS.muted,
          indent: 18,
        });
      }
      y += 9;
    }
  }

  // Stamp repeating footer on every canvas page, then assemble into A4 jsPDF
  const totalPages = pages.length;
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();
  const shortFooterTitle = report.projectTitle.slice(0, 62);

  pages.forEach((pageCanvas, idx) => {
    const pCtx = pageCanvas.getContext('2d');
    if (pCtx) {
      pCtx.strokeStyle = rgbCss(PDF_COLORS.line);
      pCtx.lineWidth = 1;
      pCtx.beginPath();
      pCtx.moveTo(MARGIN_X, PAGE_H - 46);
      pCtx.lineTo(PAGE_W - MARGIN_X, PAGE_H - 46);
      pCtx.stroke();

      pCtx.font = `400 10.5px ${fontStack}`;
      pCtx.fillStyle = rgbCss(PDF_COLORS.muted);
      pCtx.textAlign = 'left';
      pCtx.fillText(`BriefReady  |  ${shortFooterTitle}`, MARGIN_X, PAGE_H - 34);
      pCtx.textAlign = 'right';
      pCtx.fillText(`Page ${idx + 1} of ${totalPages}`, PAGE_W - MARGIN_X, PAGE_H - 34);
    }

    if (idx > 0) pdf.addPage();
    const dataUrl = pageCanvas.toDataURL('image/jpeg', 0.92);
    pdf.addImage(dataUrl, 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  });

  return pdf;
}

export async function generateReportPdfAsync(input: ExportReportInput): Promise<jsPDF> {
  const report = normalizeReport(input);
  const sampleText = collectReportTextSample(report);
  const needsUnicodeShaping =
    hasIndicScript(sampleText) ||
    Boolean(input.analysis.outputLanguage && input.analysis.outputLanguage !== 'en');

  if (needsUnicodeShaping && typeof document !== 'undefined') {
    return generateShapedUnicodePdf(input);
  }
  return generateReportPdf(input);
}

export async function downloadReportPdf(input: ExportReportInput): Promise<string> {
  const report = normalizeReport(input);
  const sampleText = collectReportTextSample(report);
  const language = resolveReportLanguage(input.analysis, sampleText);
  const filename = sanitizeReportFilename(
    input.title || input.analysis.suggestedTitle,
    'pdf',
    language
  );
  const doc = await generateReportPdfAsync(input);
  doc.save(filename);
  return filename;
}

// ============================================================================
// Word (.docx) Generation (docx library — genuine editable OOXML document)
// ============================================================================

const DOCX_HEX = {
  navy: '0B1120',
  ink: '0F172A',
  body: '334155',
  muted: '64748B',
  line: 'CBD5E1',
  subtleBg: 'F4F6FA',
  indigo: '3730A3',
  teal: '0F766E',
  amber: 'B45309',
  crimson: 'B91C1C',
  violet: '6D28D9',
};

const FONT_FAMILY = 'Calibri';

interface DocxFontConfig {
  font: string | { ascii: string; hAnsi: string; cs: string; eastAsia: string };
}

function makeDocxFontConfig(csFont: string): DocxFontConfig {
  if (!csFont || csFont === FONT_FAMILY) {
    return { font: FONT_FAMILY };
  }
  return {
    font: {
      ascii: FONT_FAMILY,
      hAnsi: FONT_FAMILY,
      cs: csFont,
      eastAsia: csFont,
    },
  };
}

function makeRunProps(
  fontCfg: DocxFontConfig,
  opts: {
    size: number;
    color: string;
    bold?: boolean;
    italics?: boolean;
  }
) {
  return {
    font: fontCfg.font,
    size: opts.size,
    sizeComplexScript: opts.size,
    color: opts.color,
    bold: opts.bold,
    boldComplexScript: opts.bold,
    italics: opts.italics,
    italicsComplexScript: opts.italics,
  };
}

function docxSectionHeading(
  text: string,
  fontCfg: DocxFontConfig,
  accentHex = DOCX_HEX.indigo
): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 320, after: 140 },
    border: {
      bottom: { color: accentHex, size: 12, space: 4, style: BorderStyle.SINGLE },
    },
    keepNext: true,
    children: [
      new TextRun({
        text,
        ...makeRunProps(fontCfg, {
          bold: true,
          size: 28, // 14pt
          color: DOCX_HEX.ink,
        }),
      }),
    ],
  });
}

function docxSubHeading(
  text: string,
  fontCfg: DocxFontConfig,
  colorHex = DOCX_HEX.ink
): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 220, after: 90 },
    keepNext: true,
    children: [
      new TextRun({
        text,
        ...makeRunProps(fontCfg, {
          bold: true,
          size: 22, // 11pt
          color: colorHex,
        }),
      }),
    ],
  });
}

function docxBodyParagraph(
  text: string,
  fontCfg: DocxFontConfig,
  opts?: { color?: string; italic?: boolean; size?: number; spaceAfter?: number; indentLeft?: number }
): Paragraph {
  return new Paragraph({
    spacing: { after: opts?.spaceAfter ?? 100, line: 276 },
    indent: opts?.indentLeft ? { left: opts.indentLeft } : undefined,
    children: [
      new TextRun({
        text,
        ...makeRunProps(fontCfg, {
          size: opts?.size ?? 21, // 10.5pt
          color: opts?.color ?? DOCX_HEX.body,
          italics: opts?.italic,
        }),
      }),
    ],
  });
}

function docxBullet(text: string, fontCfg: DocxFontConfig): Paragraph {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 70, line: 268 },
    children: [
      new TextRun({
        text,
        ...makeRunProps(fontCfg, {
          size: 21,
          color: DOCX_HEX.body,
        }),
      }),
    ],
  });
}

function statusHex(status: RequirementStatus): string {
  if (status === 'Confirmed') return DOCX_HEX.teal;
  if (status === 'Unclear') return DOCX_HEX.amber;
  return DOCX_HEX.crimson;
}

export function buildReportDocument(input: ExportReportInput): Document {
  const report = normalizeReport(input);
  const sampleText = collectReportTextSample(report);
  const language = resolveReportLanguage(input.analysis, sampleText);
  const csFont = getDocxCsFont(language, sampleText);
  const fontCfg = makeDocxFontConfig(csFont);
  const children: Array<Paragraph | Table> = [];

  // Branded Document Header Table (deep navy masthead)
  const openQuestionsCount = report.questions.filter((q) => !q.resolved).length;
  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: DOCX_HEX.navy },
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: DOCX_HEX.navy },
              left: { style: BorderStyle.NONE, size: 0, color: DOCX_HEX.navy },
              right: { style: BorderStyle.NONE, size: 0, color: DOCX_HEX.navy },
              bottom: { style: BorderStyle.SINGLE, size: 18, color: '14B8A6' },
            },
            margins: { top: 260, bottom: 260, left: 320, right: 320 },
            children: [
              new Paragraph({
                spacing: { after: 80 },
                children: [
                  new TextRun({
                    text: 'BRIEFREADY',
                    ...makeRunProps(fontCfg, {
                      bold: true,
                      size: 18,
                      color: '5EEAD4',
                    }),
                  }),
                  new TextRun({
                    text:
                      language !== 'en'
                        ? `   |   Project Specification Report   |   ${report.generatedDateLabel}   |   ${getLanguageDisplayLabel(language)}`
                        : `   |   Project Specification Report   |   ${report.generatedDateLabel}`,
                    ...makeRunProps(fontCfg, {
                      size: 18,
                      color: 'CBD5E1',
                    }),
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 110 },
                children: [
                  new TextRun({
                    text: report.projectTitle,
                    ...makeRunProps(fontCfg, {
                      bold: true,
                      size: 40, // 20pt
                      color: 'FFFFFF',
                    }),
                  }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({
                    text: [
                      `${report.confirmedRequirements.length} Confirmed`,
                      `${report.unclearRequirements.length} Unclear`,
                      `${report.missingRequirements.length} Missing`,
                      `${report.ambiguities.length} Ambiguities`,
                      `${openQuestionsCount} Open Questions`,
                    ].join('   ·   '),
                    ...makeRunProps(fontCfg, {
                      size: 18,
                      color: 'E2E8F0',
                    }),
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  children.push(headerTable);

  // Project Overview
  if (report.overview) {
    children.push(docxSectionHeading('Project Overview', fontCfg, DOCX_HEX.indigo));
    report.overview.split('\n').forEach((line) => {
      const trimmed = line.trim();
      if (trimmed) children.push(docxBodyParagraph(trimmed, fontCfg));
    });
  }

  // Original Client Request
  if (report.originalRequest) {
    children.push(docxSectionHeading('Original Client Request', fontCfg, DOCX_HEX.indigo));
    const requestLines = report.originalRequest
      .split('\n')
      .map((line) => line.trim())
      .filter((line, idx, arr) => line.length > 0 || (idx > 0 && arr[idx - 1].length > 0));

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: DOCX_HEX.subtleBg },
                borders: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: DOCX_HEX.line },
                  bottom: { style: BorderStyle.SINGLE, size: 4, color: DOCX_HEX.line },
                  left: { style: BorderStyle.SINGLE, size: 4, color: DOCX_HEX.line },
                  right: { style: BorderStyle.SINGLE, size: 4, color: DOCX_HEX.line },
                },
                margins: { top: 160, bottom: 160, left: 220, right: 220 },
                children: requestLines.map(
                  (line) =>
                    new Paragraph({
                      spacing: { after: line ? 70 : 110, line: 268 },
                      children: [
                        new TextRun({
                          text: line || ' ',
                          ...makeRunProps(fontCfg, {
                            size: 20,
                            color: DOCX_HEX.body,
                          }),
                        }),
                      ],
                    })
                ),
              }),
            ],
          }),
        ],
      })
    );
  }

  // Requirements Analysis
  const appendReqGroup = (
    heading: string,
    status: RequirementStatus,
    items: AnalysisResult['requirements'],
    includeEvidence: boolean
  ) => {
    if (items.length === 0) return;
    children.push(docxSubHeading(`${heading} (${items.length})`, fontCfg, statusHex(status)));
    items.forEach((req) => {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 40 },
          keepNext: true,
          children: [
            new TextRun({
              text: cleanText(req.title),
              ...makeRunProps(fontCfg, {
                bold: true,
                size: 21,
                color: DOCX_HEX.ink,
              }),
            }),
            new TextRun({
              text: `   [${cleanText(req.category)}]${req.needsReview ? '  (Needs review)' : ''}`,
              ...makeRunProps(fontCfg, {
                size: 18,
                color: DOCX_HEX.muted,
              }),
            }),
          ],
        })
      );
      children.push(
        docxBodyParagraph(cleanText(req.detail), fontCfg, {
          spaceAfter: includeEvidence && req.evidence ? 40 : 110,
          indentLeft: 240,
        })
      );
      if (includeEvidence && req.evidence) {
        const matchLabel = req.evidenceVerified ? 'Matched in source' : 'Unverified quote';
        children.push(
          docxBodyParagraph(`Evidence (${matchLabel}): "${cleanText(req.evidence)}"`, fontCfg, {
            size: 19,
            color: DOCX_HEX.muted,
            italic: true,
            spaceAfter: 120,
            indentLeft: 240,
          })
        );
      }
    });
  };

  if (
    report.confirmedRequirements.length > 0 ||
    report.unclearRequirements.length > 0 ||
    report.missingRequirements.length > 0
  ) {
    children.push(docxSectionHeading('Requirements Analysis', fontCfg, DOCX_HEX.teal));
    appendReqGroup('Confirmed Requirements', 'Confirmed', report.confirmedRequirements, true);
    appendReqGroup('Unclear Requirements', 'Unclear', report.unclearRequirements, true);
    appendReqGroup('Missing Requirements', 'Missing', report.missingRequirements, false);
  }

  // Detected Ambiguities
  if (report.ambiguities.length > 0) {
    children.push(docxSectionHeading('Detected Ambiguities', fontCfg, DOCX_HEX.violet));
    report.ambiguities.forEach((amb, idx) => {
      children.push(
        new Paragraph({
          spacing: { before: 90, after: 40 },
          keepNext: true,
          children: [
            new TextRun({
              text: `${idx + 1}. "${cleanText(amb.phrase)}"`,
              ...makeRunProps(fontCfg, {
                bold: true,
                size: 21,
                color: DOCX_HEX.violet,
              }),
            }),
          ],
        })
      );
      children.push(
        docxBodyParagraph(`Issue: ${cleanText(amb.whyAmbiguous)}`, fontCfg, {
          spaceAfter: 35,
          indentLeft: 260,
        })
      );
      children.push(
        docxBodyParagraph(`Clarification needed: ${cleanText(amb.clarificationNeeded)}`, fontCfg, {
          color: DOCX_HEX.ink,
          spaceAfter: 120,
          indentLeft: 260,
        })
      );
    });
  }

  // Clarification Questions
  if (report.questions.length > 0) {
    children.push(docxSectionHeading('Clarification Questions', fontCfg, DOCX_HEX.indigo));
    report.questions.forEach((q, idx) => {
      const metaColor = q.resolved
        ? DOCX_HEX.teal
        : q.priority === 'High'
          ? DOCX_HEX.crimson
          : q.priority === 'Medium'
            ? DOCX_HEX.amber
            : DOCX_HEX.muted;

      children.push(
        new Paragraph({
          spacing: { before: 100, after: 30 },
          keepNext: true,
          children: [
            new TextRun({
              text: `${q.resolved ? '[Resolved]' : '[Open]'}  ${q.priority} priority  ·  Impact: ${q.impactArea}${
                q.relatedItem ? `  ·  Related: ${cleanText(q.relatedItem)}` : ''
              }`,
              ...makeRunProps(fontCfg, {
                bold: true,
                size: 18,
                color: metaColor,
              }),
            }),
          ],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 40 },
          keepNext: Boolean(q.rationale || q.clientAnswer.trim()),
          children: [
            new TextRun({
              text: `${idx + 1}. ${cleanText(q.question)}`,
              ...makeRunProps(fontCfg, {
                bold: true,
                size: 21,
                color: DOCX_HEX.ink,
              }),
            }),
          ],
        })
      );
      if (q.rationale) {
        children.push(
          docxBodyParagraph(`Why it matters: ${cleanText(q.rationale)}`, fontCfg, {
            size: 20,
            spaceAfter: q.clientAnswer.trim() ? 35 : 110,
            indentLeft: 260,
          })
        );
      }
      if (q.clientAnswer.trim()) {
        children.push(
          docxBodyParagraph(`Client answer: ${cleanText(q.clientAnswer)}`, fontCfg, {
            size: 20,
            color: DOCX_HEX.teal,
            spaceAfter: 110,
            indentLeft: 260,
          })
        );
      }
    });
  }

  // Project Scope & Specification
  if (report.scopeSections.length > 0 || report.timeline || report.optionalSuggestions.length > 0) {
    children.push(docxSectionHeading('Project Scope & Specification', fontCfg, DOCX_HEX.indigo));
    report.scopeSections.forEach((section) => {
      children.push(docxSubHeading(section.heading, fontCfg, DOCX_HEX.ink));
      section.items.forEach((item) => children.push(docxBullet(item, fontCfg)));
    });
    if (report.timeline) {
      children.push(docxSubHeading('Timeline and Deadlines', fontCfg, DOCX_HEX.ink));
      report.timeline.split('\n').forEach((line) => {
        const trimmed = line.trim();
        if (trimmed) children.push(docxBodyParagraph(trimmed, fontCfg));
      });
    }
    if (report.optionalSuggestions.length > 0) {
      children.push(docxSubHeading('Optional Suggestions (Not Confirmed)', fontCfg, DOCX_HEX.muted));
      report.optionalSuggestions.forEach((item) => children.push(docxBullet(item, fontCfg)));
    }
  }

  // Deliverables Checklist
  if (report.deliverables.length > 0) {
    children.push(docxSectionHeading('Deliverables Checklist', fontCfg, DOCX_HEX.teal));
    report.deliverables.forEach((item) => {
      const mark = item.completed ? '☑' : '☐';
      const statusLabel = item.status === 'Confirmed' ? 'Confirmed' : 'Requires clarification';
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 35 },
          keepNext: Boolean(item.description || item.evidence),
          children: [
            new TextRun({
              text: `${mark}  ${cleanText(item.title)}`,
              ...makeRunProps(fontCfg, {
                bold: true,
                size: 21,
                color: DOCX_HEX.ink,
              }),
            }),
            new TextRun({
              text: `   (${statusLabel})`,
              ...makeRunProps(fontCfg, {
                size: 18,
                color: item.status === 'Confirmed' ? DOCX_HEX.teal : DOCX_HEX.amber,
              }),
            }),
          ],
        })
      );
      if (item.description) {
        children.push(
          docxBodyParagraph(cleanText(item.description), fontCfg, {
            size: 20,
            spaceAfter: item.evidence ? 30 : 100,
            indentLeft: 300,
          })
        );
      }
      if (item.evidence) {
        children.push(
          docxBodyParagraph(`Source quote: "${cleanText(item.evidence)}"`, fontCfg, {
            size: 19,
            color: DOCX_HEX.muted,
            italic: true,
            spaceAfter: 100,
            indentLeft: 300,
          })
        );
      }
    });
  }

  return new Document({
    creator: 'BriefReady',
    title: `${report.projectTitle} — Project Specification Report`,
    description: 'Generated locally by BriefReady from verified project analysis data.',
    sections: [
      {
        properties: {
          page: {
            margin: { top: 960, bottom: 960, left: 1000, right: 1000 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                border: {
                  top: { color: DOCX_HEX.line, size: 6, space: 6, style: BorderStyle.SINGLE },
                },
                children: [
                  new TextRun({
                    text: `BriefReady  |  ${report.projectTitle.slice(0, 56)}   ·   Page `,
                    ...makeRunProps(fontCfg, {
                      size: 16,
                      color: DOCX_HEX.muted,
                    }),
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    ...makeRunProps(fontCfg, {
                      size: 16,
                      color: DOCX_HEX.muted,
                    }),
                  }),
                  new TextRun({
                    text: ' of ',
                    ...makeRunProps(fontCfg, {
                      size: 16,
                      color: DOCX_HEX.muted,
                    }),
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    ...makeRunProps(fontCfg, {
                      size: 16,
                      color: DOCX_HEX.muted,
                    }),
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
}

export async function generateReportDocxBlob(input: ExportReportInput): Promise<Blob> {
  const doc = buildReportDocument(input);
  return Packer.toBlob(doc);
}

export async function downloadReportDocx(input: ExportReportInput): Promise<string> {
  const report = normalizeReport(input);
  const sampleText = collectReportTextSample(report);
  const language = resolveReportLanguage(input.analysis, sampleText);
  const filename = sanitizeReportFilename(
    input.title || input.analysis.suggestedTitle,
    'docx',
    language
  );
  const blob = await generateReportDocxBlob(input);
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return filename;
}
