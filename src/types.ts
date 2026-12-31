import type { LanguageCode, OutputLanguagePreference } from './lib/languages';

export type RequirementStatus = 'Confirmed' | 'Unclear' | 'Missing';

export type RequirementCategory =
  | 'Requirement'
  | 'Feature'
  | 'Deliverable'
  | 'Constraint'
  | 'Deadline'
  | 'Responsibility'
  | 'Technical';

export type QuestionPriority = 'High' | 'Medium' | 'Low';

export type ImpactArea = 'Scope' | 'Cost' | 'Effort' | 'Timeline' | 'Deliverables';

export type DeliverableStatus = 'Confirmed' | 'Needs Clarification';

export type WorkspaceSection =
  | 'home'
  | 'original'
  | 'requirements'
  | 'ambiguities'
  | 'questions'
  | 'brief'
  | 'deliverables'
  | 'drafts';

export interface RequirementItem {
  id: string;
  title: string;
  category: RequirementCategory;
  status: RequirementStatus;
  detail: string;
  evidence: string | null;
  evidenceVerified: boolean;
  needsReview: boolean;
  reviewReason: string | null;
}

export interface AmbiguityItem {
  id: string;
  phrase: string;
  whyAmbiguous: string;
  clarificationNeeded: string;
  evidenceVerified: boolean;
  needsReview: boolean;
  reviewReason: string | null;
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  priority: QuestionPriority;
  impactArea: ImpactArea;
  rationale: string;
  relatedItem: string | null;
  resolved: boolean;
  clientAnswer: string;
  confirmedAnswer?: string | null;
  confirmedAt?: string | null;
}

export interface ProjectBrief {
  overview: string;
  objectives: string[];
  confirmedRequirements: string[];
  featuresAndFunctionality: string[];
  deliverables: string[];
  technicalRequirements: string[];
  constraints: string[];
  timelineAndDeadlines: string;
  responsibilities: string[];
  unresolvedDecisions: string[];
  suggestions?: string[];
}

export interface DeliverableChecklistItem {
  id: string;
  title: string;
  description: string;
  status: DeliverableStatus;
  evidence: string | null;
  evidenceVerified: boolean;
  completed: boolean;
  needsReview: boolean;
  reviewReason?: string | null;
}

export interface ValidationSummary {
  totalRequirements: number;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  verifiedEvidenceCount: number;
  downgradedCount: number;
  flaggedForReviewCount: number;
  strippedMissingEvidenceCount: number;
  unverifiedAmbiguitiesCount: number;
  deduplicatedQuestionsCount: number;
  filteredBriefItemsCount?: number;
  downgradedDeliverablesCount?: number;
  notes: string[];
}

export interface AnalysisBaseline {
  requirements: RequirementItem[];
  projectBrief: ProjectBrief;
  deliverablesChecklist?: DeliverableChecklistItem[];
}

export interface AnalysisResult {
  suggestedTitle: string;
  requirements: RequirementItem[];
  ambiguities: AmbiguityItem[];
  clarificationQuestions: ClarificationQuestion[];
  projectBrief: ProjectBrief;
  deliverablesChecklist: DeliverableChecklistItem[];
  validationSummary: ValidationSummary;
  analyzedAt: string;
  detectedLanguage?: LanguageCode;
  outputLanguage?: LanguageCode;
  requestedOutputLanguage?: OutputLanguagePreference;
  baseline?: AnalysisBaseline;
}

export interface DraftRecord {
  id: string;
  title: string;
  originalRequest: string;
  analysis: AnalysisResult;
  outputLanguagePreference?: OutputLanguagePreference;
  createdAt: string;
  updatedAt: string;
}

export interface ApiStatusResponse {
  configured: boolean;
  maxInputChars: number;
  minInputChars: number;
}

export interface ApiErrorResponse {
  error: string;
  code:
    | 'API_KEY_MISSING'
    | 'INVALID_INPUT'
    | 'INPUT_TOO_SHORT'
    | 'INPUT_TOO_LONG'
    | 'RATE_LIMITED'
    | 'AUTH_ERROR'
    | 'INVALID_AI_OUTPUT'
    | 'NETWORK_ERROR'
    | 'TIMEOUT'
    | 'SERVER_ERROR';
  retryable: boolean;
  details?: string;
}
