import type {
  AnalysisBaseline,
  AnalysisResult,
  ClarificationQuestion,
  DeliverableChecklistItem,
  ProjectBrief,
  RequirementItem,
} from '../types';
import { recalcValidationCounts } from './formatters';

export function getOrCreateBaseline(analysis: AnalysisResult): AnalysisBaseline {
  if (analysis.baseline) {
    return {
      requirements: JSON.parse(JSON.stringify(analysis.baseline.requirements)),
      projectBrief: JSON.parse(JSON.stringify(analysis.baseline.projectBrief)),
      deliverablesChecklist: JSON.parse(
        JSON.stringify(analysis.baseline.deliverablesChecklist ?? [])
      ),
    };
  }

  return {
    requirements: JSON.parse(JSON.stringify(analysis.requirements)),
    projectBrief: JSON.parse(JSON.stringify(analysis.projectBrief)),
    deliverablesChecklist: JSON.parse(JSON.stringify(analysis.deliverablesChecklist ?? [])),
  };
}

export function recomputeAnalysisWithClarifications(
  analysis: AnalysisResult,
  updatedQuestions: ClarificationQuestion[]
): AnalysisResult {
  const baseline = getOrCreateBaseline(analysis);

  // Deep clone baseline to compute current authoritative state
  const currentRequirements: RequirementItem[] = JSON.parse(
    JSON.stringify(baseline.requirements)
  );
  const currentBrief: ProjectBrief = JSON.parse(JSON.stringify(baseline.projectBrief));
  const currentDeliverables: DeliverableChecklistItem[] = JSON.parse(
    JSON.stringify(baseline.deliverablesChecklist ?? [])
  );

  // Active confirmed questions with a non-empty answer
  const activeQuestions = updatedQuestions.filter(
    (q) => q.confirmedAnswer && q.confirmedAnswer.trim().length > 0
  );

  // 1. Process Requirements
  activeQuestions.forEach((q) => {
    const answer = q.confirmedAnswer!.trim();
    const targetRelated = (q.relatedItem || '').toLowerCase().trim();
    const qLower = q.question.toLowerCase().trim();

    // Match requirement by relatedItem or keyword
    let matchedIndex = currentRequirements.findIndex((r) => {
      const rTitle = r.title.toLowerCase();
      if (
        targetRelated &&
        (rTitle === targetRelated ||
          rTitle.includes(targetRelated) ||
          targetRelated.includes(rTitle))
      ) {
        return true;
      }
      return false;
    });

    if (matchedIndex < 0) {
      matchedIndex = currentRequirements.findIndex((r) => {
        const rTitle = r.title.toLowerCase();
        return qLower.includes(rTitle) || rTitle.includes(qLower.slice(0, 15));
      });
    }

    if (matchedIndex >= 0) {
      const existing = currentRequirements[matchedIndex];
      // Check baseline requirement to preserve original detail
      const baseReq = baseline.requirements.find((br) => br.id === existing.id);
      const originalDetail = baseReq ? baseReq.detail : existing.detail;

      currentRequirements[matchedIndex] = {
        ...existing,
        status: 'Confirmed',
        detail: `${originalDetail}\n\n[Client Clarification]: "${answer}" (Confirmed answer to: ${q.question})`,
        evidence: `Client clarification response: "${answer}"`,
        evidenceVerified: true,
        needsReview: false,
        reviewReason: null,
      };
    } else {
      const dynamicReqId = `req-clarified-${q.id}`;
      const existingDynIdx = currentRequirements.findIndex((r) => r.id === dynamicReqId);
      const dynamicItem: RequirementItem = {
        id: dynamicReqId,
        title: q.relatedItem || q.question.replace(/\?$/, '').slice(0, 50),
        category:
          q.impactArea === 'Timeline'
            ? 'Deadline'
            : q.impactArea === 'Cost'
              ? 'Constraint'
              : 'Requirement',
        status: 'Confirmed',
        detail: `Client clarification response: "${answer}" (Question: ${q.question})`,
        evidence: `Client clarification response: "${answer}"`,
        evidenceVerified: true,
        needsReview: false,
        reviewReason: null,
      };

      if (existingDynIdx >= 0) {
        currentRequirements[existingDynIdx] = dynamicItem;
      } else {
        currentRequirements.push(dynamicItem);
      }
    }
  });

  // 2. Timeline and Deadlines
  const isTimeline = (q: ClarificationQuestion) => {
    if (q.impactArea === 'Timeline') return true;
    const qLower = q.question.toLowerCase();
    const rLower = (q.relatedItem || '').toLowerCase();
    if (rLower.includes('deadline') || rLower.includes('timeline') || rLower.includes('launch date')) {
      return true;
    }
    if (
      qLower.includes('launch date') ||
      qLower.includes('calendar launch') ||
      qLower.includes('target date') ||
      qLower.includes('cutoff date')
    ) {
      return true;
    }
    return false;
  };

  const timelineQuestions = activeQuestions.filter(isTimeline);
  if (timelineQuestions.length > 0) {
    if (timelineQuestions.length === 1) {
      currentBrief.timelineAndDeadlines = `Target launch date: ${timelineQuestions[0].confirmedAnswer}. (Status: Confirmed by client).`;
    } else {
      currentBrief.timelineAndDeadlines = timelineQuestions
        .map(
          (tq) =>
            `${tq.relatedItem || 'Target launch date'}: ${tq.confirmedAnswer}. (Status: Confirmed by client).`
        )
        .join(' ');
    }
  } else {
    currentBrief.timelineAndDeadlines = baseline.projectBrief.timelineAndDeadlines;
  }

  // 3. Constraints & Budget
  const isCost = (q: ClarificationQuestion) => {
    if (q.impactArea === 'Cost') return true;
    const qLower = q.question.toLowerCase();
    const rLower = (q.relatedItem || '').toLowerCase();
    if (rLower.includes('budget') || rLower.includes('cost') || rLower.includes('pricing')) {
      return true;
    }
    if (qLower.includes('budget') || qLower.includes('total cost')) {
      return true;
    }
    return false;
  };

  const costQuestions = activeQuestions.filter(isCost);
  if (costQuestions.length > 0) {
    const baseConstraints = baseline.projectBrief.constraints.filter(
      (c) => !c.toLowerCase().includes('budget') && !c.toLowerCase().includes('cost')
    );
    costQuestions.forEach((cq) => {
      baseConstraints.push(
        `Confirmed budget / financial constraint: ${cq.confirmedAnswer} (Source: Client clarification response)`
      );
    });
    currentBrief.constraints = baseConstraints;
  } else {
    currentBrief.constraints = [...baseline.projectBrief.constraints];
  }

  // 4. Deliverables
  const isDeliverable = (q: ClarificationQuestion) => {
    if (q.impactArea === 'Deliverables') return true;
    const qLower = q.question.toLowerCase();
    const rLower = (q.relatedItem || '').toLowerCase();
    if (rLower.includes('deliverable') || qLower.includes('final deliverable')) {
      return true;
    }
    return false;
  };

  const deliverableQuestions = activeQuestions.filter(isDeliverable);
  if (deliverableQuestions.length > 0) {
    const baseDeliverables = [...baseline.projectBrief.deliverables];
    deliverableQuestions.forEach((dq) => {
      const entry = `Confirmed deliverable: ${dq.confirmedAnswer} (Source: Client clarification response)`;
      if (!baseDeliverables.includes(entry)) {
        baseDeliverables.push(entry);
      }
    });
    currentBrief.deliverables = baseDeliverables;
  } else {
    currentBrief.deliverables = [...baseline.projectBrief.deliverables];
  }

  // 5. Confirmed Requirements & Features
  const otherQuestions = activeQuestions.filter(
    (q) => !isTimeline(q) && !isCost(q) && !isDeliverable(q)
  );
  const baseConfirmedReqs = [...baseline.projectBrief.confirmedRequirements];
  const baseFeatures = [...baseline.projectBrief.featuresAndFunctionality];

  otherQuestions.forEach((oq) => {
    const label = oq.relatedItem || 'Confirmed clarification';
    const entry = `${label}: ${oq.confirmedAnswer} (Source: Client clarification response)`;
    if (!baseConfirmedReqs.includes(entry)) {
      baseConfirmedReqs.push(entry);
    }
    if (
      oq.impactArea === 'Scope' ||
      oq.question.toLowerCase().includes('feature') ||
      oq.question.toLowerCase().includes('account') ||
      oq.question.toLowerCase().includes('catalog') ||
      oq.question.toLowerCase().includes('shipping')
    ) {
      if (!baseFeatures.includes(entry)) {
        baseFeatures.push(entry);
      }
    }
  });

  currentBrief.confirmedRequirements = baseConfirmedReqs;
  currentBrief.featuresAndFunctionality = baseFeatures;

  // 6. Unresolved Decisions
  let newUnresolved = [...baseline.projectBrief.unresolvedDecisions];
  activeQuestions.forEach((aq) => {
    newUnresolved = newUnresolved.filter((decision) => {
      const dLower = decision.toLowerCase();
      if (
        aq.impactArea === 'Timeline' &&
        (dLower.includes('launch') ||
          dLower.includes('date') ||
          dLower.includes('deadline') ||
          dLower.includes('schedule'))
      ) {
        return false;
      }
      if (aq.impactArea === 'Cost' && (dLower.includes('budget') || dLower.includes('cost'))) {
        return false;
      }
      if (aq.relatedItem && dLower.includes(aq.relatedItem.toLowerCase())) {
        return false;
      }
      return true;
    });
  });
  currentBrief.unresolvedDecisions = newUnresolved;

  // 7. Deliverables Checklist
  activeQuestions.forEach((aq) => {
    if (aq.relatedItem) {
      const dIdx = currentDeliverables.findIndex((d) =>
        d.title.toLowerCase().includes(aq.relatedItem!.toLowerCase())
      );
      if (dIdx >= 0) {
        currentDeliverables[dIdx] = {
          ...currentDeliverables[dIdx],
          status: 'Confirmed',
          evidence: `Client clarification response: "${aq.confirmedAnswer}"`,
          evidenceVerified: true,
          needsReview: false,
        };
      }
    }
  });

  const updatedResult: AnalysisResult = {
    ...analysis,
    baseline,
    clarificationQuestions: updatedQuestions,
    requirements: currentRequirements,
    projectBrief: currentBrief,
    deliverablesChecklist: currentDeliverables,
  };

  return {
    ...updatedResult,
    validationSummary: recalcValidationCounts(updatedResult),
  };
}

export function confirmClarificationAnswer(
  analysis: AnalysisResult,
  questionId: string,
  rawAnswer: string
): AnalysisResult {
  const answer = rawAnswer.trim();
  const updatedQuestions: ClarificationQuestion[] = analysis.clarificationQuestions.map((q) =>
    q.id === questionId
      ? {
          ...q,
          clientAnswer: answer,
          confirmedAnswer: answer.length > 0 ? answer : null,
          confirmedAt: answer.length > 0 ? new Date().toISOString() : null,
          resolved: answer.length > 0,
        }
      : q
  );

  return recomputeAnalysisWithClarifications(analysis, updatedQuestions);
}

export function withdrawClarificationAnswer(
  analysis: AnalysisResult,
  questionId: string
): AnalysisResult {
  const updatedQuestions: ClarificationQuestion[] = analysis.clarificationQuestions.map((q) =>
    q.id === questionId
      ? {
          ...q,
          clientAnswer: '',
          confirmedAnswer: null,
          confirmedAt: null,
          resolved: false,
        }
      : q
  );

  return recomputeAnalysisWithClarifications(analysis, updatedQuestions);
}

// Retain backward compatibility with previous name
export function propagateClarificationAnswer(
  analysis: AnalysisResult,
  questionId: string,
  rawAnswer: string
): AnalysisResult {
  return confirmClarificationAnswer(analysis, questionId, rawAnswer);
}
