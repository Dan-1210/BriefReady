import type {
  AmbiguityItem,
  AnalysisResult,
  ClarificationQuestion,
  DeliverableChecklistItem,
  ProjectBrief,
  RequirementItem,
} from '../types';

function formatBulletSection(title: string, items: string[]): string {
  if (items.length === 0) {
    return `## ${title}\nTo be confirmed\n`;
  }
  return `## ${title}\n${items.map((item) => `- ${item}`).join('\n')}\n`;
}

export function formatProjectBriefText(title: string, brief: ProjectBrief): string {
  const heading = title.trim() || 'Project Brief';
  return [
    `# ${heading}`,
    '',
    '## Project Overview',
    brief.overview.trim() || 'To be confirmed',
    '',
    formatBulletSection('Objectives', brief.objectives),
    formatBulletSection('Confirmed Requirements', brief.confirmedRequirements),
    formatBulletSection('Features and Functionality', brief.featuresAndFunctionality),
    formatBulletSection('Deliverables', brief.deliverables),
    formatBulletSection('Technical Requirements', brief.technicalRequirements),
    formatBulletSection('Constraints', brief.constraints),
    '## Timeline and Deadlines',
    brief.timelineAndDeadlines.trim() || 'To be confirmed',
    '',
    formatBulletSection('Responsibilities', brief.responsibilities),
    formatBulletSection('Unresolved Decisions', brief.unresolvedDecisions),
    ...(brief.suggestions && brief.suggestions.length > 0
      ? [formatBulletSection('Optional Suggestions (Not Confirmed)', brief.suggestions)]
      : []),
  ]
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function formatQuestionsText(
  title: string,
  questions: ClarificationQuestion[],
  includeResolved = false
): string {
  const list = includeResolved ? questions : questions.filter((q) => !q.resolved);
  if (list.length === 0) {
    return 'No open clarification questions.';
  }

  const lines: string[] = [
    `${title.trim() || 'Project'} — Clarification Questions`,
    '',
  ];

  (['High', 'Medium', 'Low'] as const).forEach((priority) => {
    const group = list.filter((q) => q.priority === priority);
    if (group.length === 0) return;
    lines.push(`${priority} Priority`);
    group.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question} [${q.impactArea}]`);
      if (q.rationale) {
        lines.push(`   Why it matters: ${q.rationale}`);
      }
      if (q.clientAnswer.trim()) {
        lines.push(`   Client answer: ${q.clientAnswer.trim()}`);
      }
    });
    lines.push('');
  });

  return lines.join('\n').trim();
}

export function formatChecklistText(
  title: string,
  items: DeliverableChecklistItem[]
): string {
  if (items.length === 0) {
    return 'No deliverables listed.';
  }
  const lines = [`${title.trim() || 'Project'} — Deliverables Checklist`, ''];
  items.forEach((item) => {
    const mark = item.completed ? '[x]' : '[ ]';
    lines.push(`${mark} ${item.title} (${item.status})`);
    if (item.description) {
      lines.push(`    ${item.description}`);
    }
  });
  return lines.join('\n').trim();
}

export function formatRequirementsText(
  title: string,
  requirements: RequirementItem[]
): string {
  if (requirements.length === 0) {
    return 'No requirements extracted.';
  }
  const lines = [`${title.trim() || 'Project'} — Requirement Analysis`, ''];
  (['Confirmed', 'Unclear', 'Missing'] as const).forEach((status) => {
    const group = requirements.filter((r) => r.status === status);
    if (group.length === 0) return;
    lines.push(`${status} (${group.length})`);
    group.forEach((r) => {
      lines.push(`- ${r.title} [${r.category}]${r.needsReview ? ' (Needs review)' : ''}`);
      lines.push(`  ${r.detail}`);
      if (r.evidence) {
        lines.push(`  Evidence: "${r.evidence}"`);
      }
    });
    lines.push('');
  });
  return lines.join('\n').trim();
}

export function formatAmbiguitiesText(title: string, ambiguities: AmbiguityItem[]): string {
  if (ambiguities.length === 0) {
    return 'No vague or ambiguous terms flagged.';
  }
  const lines = [`${title.trim() || 'Project'} — Ambiguity Detection`, ''];
  ambiguities.forEach((item, idx) => {
    lines.push(`${idx + 1}. "${item.phrase}"${item.needsReview ? ' (Needs review)' : ''}`);
    lines.push(`   Why ambiguous: ${item.whyAmbiguous}`);
    lines.push(`   Clarification needed: ${item.clarificationNeeded}`);
    lines.push('');
  });
  return lines.join('\n').trim();
}

export function formatFullReportText(title: string, analysis: AnalysisResult): string {
  return [
    formatProjectBriefText(title, analysis.projectBrief),
    '',
    '---',
    '',
    formatRequirementsText(title, analysis.requirements),
    '',
    '---',
    '',
    formatQuestionsText(title, analysis.clarificationQuestions, true),
    '',
    '---',
    '',
    formatChecklistText(title, analysis.deliverablesChecklist),
  ].join('\n');
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function recalcValidationCounts(analysis: AnalysisResult): AnalysisResult['validationSummary'] {
  const confirmedCount = analysis.requirements.filter((r) => r.status === 'Confirmed').length;
  const unclearCount = analysis.requirements.filter((r) => r.status === 'Unclear').length;
  const missingCount = analysis.requirements.filter((r) => r.status === 'Missing').length;
  const verifiedEvidenceCount = analysis.requirements.filter((r) => r.evidenceVerified).length;
  const flaggedForReviewCount =
    analysis.requirements.filter((r) => r.needsReview).length +
    analysis.ambiguities.filter((a) => a.needsReview).length;

  return {
    ...analysis.validationSummary,
    totalRequirements: analysis.requirements.length,
    confirmedCount,
    unclearCount,
    missingCount,
    verifiedEvidenceCount,
    flaggedForReviewCount,
  };
}
