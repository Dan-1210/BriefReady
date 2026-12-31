import type {
  AmbiguityItem,
  AnalysisResult,
  ClarificationQuestion,
  DeliverableChecklistItem,
  DeliverableStatus,
  ImpactArea,
  ProjectBrief,
  QuestionPriority,
  RequirementCategory,
  RequirementItem,
  RequirementStatus,
  ValidationSummary,
} from '../src/types.ts';
import { decodeHtmlEntities } from '../src/lib/text.ts';
import {
  detectScriptLanguage,
  normalizeLanguageCode,
  normalizeOutputLanguagePreference,
  type LanguageCode,
  type OutputLanguagePreference,
} from '../src/lib/languages.ts';

export const MIN_INPUT_CHARS = 20;
export const MAX_INPUT_CHARS = 30000;

export class InvalidAIOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidAIOutputError';
  }
}

const VALID_CATEGORIES = new Set<RequirementCategory>([
  'Requirement',
  'Feature',
  'Deliverable',
  'Constraint',
  'Deadline',
  'Responsibility',
  'Technical',
]);

const VALID_STATUSES = new Set<RequirementStatus>(['Confirmed', 'Unclear', 'Missing']);
const VALID_PRIORITIES = new Set<QuestionPriority>(['High', 'Medium', 'Low']);
const VALID_IMPACT_AREAS = new Set<ImpactArea>([
  'Scope',
  'Cost',
  'Effort',
  'Timeline',
  'Deliverables',
]);
const VALID_DELIVERABLE_STATUSES = new Set<DeliverableStatus>([
  'Confirmed',
  'Needs Clarification',
]);

const PRIORITY_RANK: Record<QuestionPriority, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

/**
 * General patterns for subjective, unmeasurable, or vague expressions that
 * must NOT be classified as Confirmed without measurable criteria or firm dates.
 */
const VAGUE_SUBJECTIVE_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bmodern\b/i, label: 'modern' },
  { pattern: /\battractive\b/i, label: 'attractive' },
  { pattern: /\bappealing\b/i, label: 'appealing' },
  { pattern: /\bbeautiful\b/i, label: 'beautiful' },
  { pattern: /\bstunning\b/i, label: 'stunning' },
  { pattern: /\bsleek\b/i, label: 'sleek' },
  { pattern: /\bstylish\b/i, label: 'stylish' },
  { pattern: /\btrendy\b/i, label: 'trendy' },
  { pattern: /\beye[- ]catching\b/i, label: 'eye-catching' },
  { pattern: /\bprofessional(?:[- ]looking)?\b/i, label: 'professional' },
  { pattern: /\bpolished\b/i, label: 'polished' },
  { pattern: /\bclean (?:design|look|ui|layout|interface)\b/i, label: 'clean design' },
  { pattern: /\beasy to use\b/i, label: 'easy to use' },
  { pattern: /\beasy[- ]to[- ]use\b/i, label: 'easy-to-use' },
  { pattern: /\beasy to manage\b/i, label: 'easy to manage' },
  { pattern: /\beasy to navigate\b/i, label: 'easy to navigate' },
  { pattern: /\buser[- ]friendly\b/i, label: 'user-friendly' },
  { pattern: /\bintuitive\b/i, label: 'intuitive' },
  { pattern: /\bseamless(?:ly)?\b/i, label: 'seamless' },
  { pattern: /\bsimple\b/i, label: 'simple' },
  { pattern: /\bstraightforward\b/i, label: 'straightforward' },
  { pattern: /\bload(?:s|ing)?\s+quickly\b/i, label: 'load quickly' },
  { pattern: /\bload(?:s|ing)?\s+fast\b/i, label: 'load fast' },
  { pattern: /\bfast\b/i, label: 'fast' },
  { pattern: /\bquickly\b/i, label: 'quickly' },
  { pattern: /\bhigh[- ]performance\b/i, label: 'high performance' },
  { pattern: /\bscalable\b/i, label: 'scalable' },
  { pattern: /\brobust\b/i, label: 'robust' },
  { pattern: /\bflexible\b/i, label: 'flexible' },
  { pattern: /\bfuture[- ]proof\b/i, label: 'future-proof' },
  { pattern: /\bengaging\b/i, label: 'engaging' },
  { pattern: /\baffordable\b/i, label: 'affordable' },
  { pattern: /\bcheap\b/i, label: 'cheap' },
  { pattern: /\breasonable (?:budget|price|cost|timeframe|timeline)\b/i, label: 'reasonable' },
  { pattern: /\bmobile[- ]friendly\b/i, label: 'mobile-friendly' },
  { pattern: /\bseo[- ]friendly\b/i, label: 'SEO-friendly' },
];

const VAGUE_URGENCY_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bas soon as possible\b/i, label: 'as soon as possible' },
  { pattern: /\basap\b/i, label: 'ASAP' },
  { pattern: /\burgent(?:ly)?\b/i, label: 'urgent' },
  { pattern: /\bright away\b/i, label: 'right away' },
  { pattern: /\bimmediately\b/i, label: 'immediately' },
  { pattern: /\bsoon\b/i, label: 'soon' },
  { pattern: /\bshortly\b/i, label: 'shortly' },
  { pattern: /\bin the near future\b/i, label: 'in the near future' },
  { pattern: /\bno rush\b/i, label: 'no rush' },
  { pattern: /\bwhenever\b/i, label: 'whenever' },
];

const CONCRETE_DATE_PATTERN =
  /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*|q[1-4]\s+\d{4}|\d+\s+(?:day|week|month|year)s?)\b/i;

const CONCRETE_METRIC_PATTERN =
  /\b(?:\d+(?:\.\d+)?\s*(?:ms|s|sec|second|seconds|mb|kb|gb|%|fps|users?|concurrent|uptime)|wcag\s*[a-z0-9.]*|lighthouse\s*\d+)\b/i;

/**
 * Commonly invented domain/technical concepts. If any concept appears in generated
 * confirmed items, brief sections, or checklist descriptions WITHOUT matching support
 * in the original client request, it is treated as an unsupported assumption.
 */
const ASSUMPTION_GUARDS: Array<{
  label: string;
  generatedPattern: RegExp;
  sourceSupportPattern: RegExp;
}> = [
  {
    label: 'shopping cart',
    generatedPattern: /\b(?:shopping\s+cart|add[- ]to[- ]cart|cart\s+functionality|cart\s+system|cart)\b/i,
    sourceSupportPattern: /\b(?:cart|basket|bag)\b/i,
  },
  {
    label: 'checkout workflow',
    generatedPattern: /\b(?:check[- ]?out(?:\s+(?:flow|workflow|process|page))?)\b/i,
    sourceSupportPattern: /\bcheck[- ]?out\b/i,
  },
  {
    label: 'payment processing',
    generatedPattern: /\b(?:payment\s+(?:gateway|processing|integration|system|method)|stripe|paypal|square|credit\s+card\s+processing)\b/i,
    sourceSupportPattern: /\b(?:payment|pay|paid|billing|invoice|stripe|paypal|square|card|transaction|purchase)\b/i,
  },
  {
    label: 'admin dashboard',
    generatedPattern: /\b(?:admin(?:istrator)?\s+(?:dashboard|panel|portal|interface|area|console)|back[- ]office)\b/i,
    sourceSupportPattern: /\b(?:admin|administrator|dashboard|back[- ]office|control\s+panel)\b/i,
  },
  {
    label: 'CMS',
    generatedPattern: /\b(?:content\s+management\s+system|cms)\b/i,
    sourceSupportPattern: /\b(?:cms|content\s+management|manage\s+content|edit\s+content)\b/i,
  },
  {
    label: 'user accounts / authentication',
    generatedPattern: /\b(?:user\s+accounts?|customer\s+accounts?|user\s+registration|sign[- ]?up|log[- ]?in|authentication|password\s+reset|role[- ]based\s+access)\b/i,
    sourceSupportPattern: /\b(?:account|accounts|register|registration|sign[- ]?up|log[- ]?in|login|auth|password|member|profile)\b/i,
  },
  {
    label: 'inventory management',
    generatedPattern: /\b(?:inventory\s+(?:management|tracking|system)|stock\s+(?:management|tracking|levels?))\b/i,
    sourceSupportPattern: /\b(?:inventory|stock)\b/i,
  },
  {
    label: 'wishlist / favorites',
    generatedPattern: /\b(?:wishlist|wish\s+list|saved\s+items|favourites?|favorites?)\b/i,
    sourceSupportPattern: /\b(?:wishlist|wish\s+list|saved\s+items|favourites?|favorites?)\b/i,
  },
  {
    label: 'reviews / ratings',
    generatedPattern: /\b(?:product\s+reviews?|customer\s+reviews?|ratings?\s+system|star\s+ratings?)\b/i,
    sourceSupportPattern: /\b(?:review|reviews|rating|ratings|testimonial)\b/i,
  },
  {
    label: 'discounts / coupons',
    generatedPattern: /\b(?:coupons?|promo(?:tion(?:al)?)?\s+codes?|discount\s+codes?)\b/i,
    sourceSupportPattern: /\b(?:coupon|promo|discount)\b/i,
  },
  {
    label: 'shipping / order tracking',
    generatedPattern: /\b(?:shipping\s+(?:integration|calculator|calculation|rates?)|order\s+(?:tracking|management|history|fulfillment)|refund\s+workflow|tax\s+calculation)\b/i,
    sourceSupportPattern: /\b(?:shipping|ship|delivery|order|orders|refund|tax|tracking)\b/i,
  },
  {
    label: 'newsletter / email marketing',
    generatedPattern: /\b(?:newsletter|mailchimp|email\s+marketing|mailing\s+list)\b/i,
    sourceSupportPattern: /\b(?:newsletter|mailchimp|mailing\s+list|email\s+marketing)\b/i,
  },
  {
    label: 'analytics / tracking',
    generatedPattern: /\b(?:google\s+analytics|analytics\s+(?:integration|dashboard|tracking)|tracking\s+pixel)\b/i,
    sourceSupportPattern: /\b(?:analytics|tracking|metrics|ga4)\b/i,
  },
  {
    label: 'SEO',
    generatedPattern: /\b(?:seo|search\s+engine\s+optimi[sz]ation)\b/i,
    sourceSupportPattern: /\b(?:seo|search\s+engine)\b/i,
  },
  {
    label: 'hosting / deployment / domain',
    generatedPattern: /\b(?:web\s+hosting|cloud\s+hosting|hosting\s+setup|deployment\s+pipeline|ci\/cd|domain\s+registration|ssl\s+certificate|cdn|automated\s+backups?)\b/i,
    sourceSupportPattern: /\b(?:host|hosting|deploy|deployment|domain|ssl|https|cdn|backup|server|cloud)\b/i,
  },
  {
    label: 'specific technology or platform',
    generatedPattern: /\b(?:wordpress|shopify|woocommerce|magento|webflow|squarespace|wix|react(?:\.js)?|next\.?js|vue(?:\.js)?|angular|svelte|node\.?js|express|python|django|flask|php|laravel|ruby\s+on\s+rails|postgresql|postgres|mysql|mongodb|redis|firebase|supabase|aws|amazon\s+web\s+services|azure|google\s+cloud|gcp|vercel|netlify|heroku|docker|kubernetes|graphql|tailwind(?:\s+css)?|figma|typescript|rest\s+api)\b/i,
    sourceSupportPattern: /\b(?:wordpress|shopify|woocommerce|magento|webflow|squarespace|wix|react|next\.?js|nextjs|vue|angular|svelte|node\.?js|nodejs|express|python|django|flask|php|laravel|rails|postgres|postgresql|mysql|mongo|mongodb|redis|firebase|supabase|aws|azure|google\s+cloud|gcp|vercel|netlify|heroku|docker|kubernetes|graphql|tailwind|figma|typescript|api)\b/i,
  },
  {
    label: 'unspecified deliverables',
    generatedPattern: /\b(?:wireframes?|mockups?|prototypes?|style\s+guide|brand\s+guidelines|user\s+training|training\s+session|technical\s+documentation|user\s+manual|source\s+code\s+handover|maintenance\s+plan|ongoing\s+support|qa\s+testing\s+report|unit\s+tests?)\b/i,
    sourceSupportPattern: /\b(?:wireframe|mockup|prototype|style\s+guide|brand|training|manual|documentation|docs|source\s+code|handover|handoff|maintenance|support|test|testing|qa)\b/i,
  },
  {
    label: 'product filtering / search',
    generatedPattern: /\b(?:search\s+bar|search\s+functionality|filter\s+by\s+(?:size|price|color|colour|category)|advanced\s+filtering|sorting\s+options)\b/i,
    sourceSupportPattern: /\b(?:search|filter|filtering|sort|sorting|size|price|color|colour|category|categories)\b/i,
  },
];

const SPECIFIC_TECH_WORD_PATTERN =
  /\b(?:wordpress|shopify|woocommerce|magento|webflow|squarespace|wix|react|next\.?js|vue|angular|svelte|node\.?js|express|python|django|flask|php|laravel|rails|postgres|postgresql|mysql|mongo|mongodb|redis|firebase|supabase|aws|azure|google\s+cloud|gcp|vercel|netlify|heroku|docker|kubernetes|graphql|tailwind|figma|typescript|rest\s+api|webhook|cms|hosting|domain|ssl|cdn|database|api|integration|browser|ios|android|mobile\s+app)\b/i;

const RESPONSIBILITY_OWNERSHIP_PATTERN =
  /\b(?:we will|we'll|our team will|our staff will|i will|i'll|client will|you will|you'll|your team will|developer will|agency will|freelancer will|responsible for|responsibility|will provide|will supply|will send|will handle|will manage|will deliver|will maintain|handled by|owned by|provided by|supplied by|in charge of)\b/i;

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'our', 'will',
  'should', 'must', 'need', 'needs', 'needed', 'have', 'has', 'are', 'was', 'were',
  'been', 'being', 'about', 'can', 'could', 'would', 'they', 'them', 'their', 'also',
  'more', 'very', 'just', 'like', 'some', 'any', 'all', 'not', 'but', 'what', 'when',
  'where', 'which', 'who', 'how', 'why', 'site', 'website', 'app', 'project', 'system',
  'feature', 'requirement', 'confirmed', 'unclear', 'missing', 'item', 'items', 'user',
  'users', 'customer', 'customers', 'client', 'clients', 'page', 'pages', 'ability',
  'allow', 'allows', 'enable', 'build', 'create', 'make', 'want', 'wants', 'design',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function safeString(value: unknown, maxLength = 2000): string {
  if (typeof value !== 'string') {
    return '';
  }
  return decodeHtmlEntities(value).trim().slice(0, maxLength);
}

function safeNullableString(value: unknown, maxLength = 1000): string | null {
  const cleaned = safeString(value, maxLength);
  return cleaned.length > 0 ? cleaned : null;
}

function safeStringArray(value: unknown, maxItems = 40, maxItemLength = 600): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    const text = safeString(item, maxItemLength);
    if (!text) continue;
    const key = normalizeForDedup(text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(text);
    if (result.length >= maxItems) break;
  }
  return result;
}

function normalizeTextForMatch(input: string): string {
  return decodeHtmlEntities(input)
    .normalize('NFC')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function normalizeForDedup(input: string): string {
  return normalizeTextForMatch(input)
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSignificantTokens(input: string): string[] {
  return normalizeForDedup(input)
    .split(' ')
    .filter((token) => {
      if (!token) return false;
      const isAsciiWord = /^[a-z0-9]+$/.test(token);
      if (isAsciiWord) {
        return token.length >= 3 && !STOP_WORDS.has(token);
      }
      // Preserve Indic / non-Latin words (combining marks make short words meaningful)
      return token.length >= 2;
    });
}

function hasStrongTokenOverlap(a: string, b: string, minRatio = 0.6): boolean {
  const tokensA = extractSignificantTokens(a);
  const tokensB = extractSignificantTokens(b);
  if (tokensA.length === 0 || tokensB.length === 0) return false;
  const setB = new Set(tokensB);
  let shared = 0;
  for (const t of tokensA) {
    if (setB.has(t)) shared += 1;
  }
  const smaller = Math.min(tokensA.length, tokensB.length);
  return shared >= 1 && shared / smaller >= minRatio;
}

export function isEvidenceInSource(evidence: string, originalRequest: string): boolean {
  const cleanedEvidence = decodeHtmlEntities(evidence)
    .trim()
    .replace(/^["'\u201C\u201D\u2018\u2019]+|["'\u201C\u201D\u2018\u2019]+$/g, '')
    .trim();
  if (cleanedEvidence.length < 2) {
    return false;
  }
  const normalizedEvidence = normalizeTextForMatch(cleanedEvidence);
  const normalizedSource = normalizeTextForMatch(originalRequest);
  if (!normalizedEvidence || !normalizedSource) {
    return false;
  }
  return normalizedSource.includes(normalizedEvidence);
}

function findVagueQualifier(
  text: string,
  category?: RequirementCategory
): string | null {
  const hasMetric = CONCRETE_METRIC_PATTERN.test(text);
  const hasDate = CONCRETE_DATE_PATTERN.test(text);

  if (category === 'Deadline' || /\b(?:deadline|launch|timeline|timeframe|due|deliver(?:ed|y)|finish|complete)\b/i.test(text)) {
    for (const rule of VAGUE_URGENCY_PATTERNS) {
      if (rule.pattern.test(text) && !hasDate) {
        return rule.label;
      }
    }
  } else {
    for (const rule of VAGUE_URGENCY_PATTERNS) {
      if (rule.pattern.test(text) && !hasDate) {
        return rule.label;
      }
    }
  }

  for (const rule of VAGUE_SUBJECTIVE_PATTERNS) {
    if (rule.pattern.test(text)) {
      // Allow performance terms ONLY if accompanied by a concrete numeric target
      if (
        (rule.label === 'fast' ||
          rule.label === 'quickly' ||
          rule.label === 'load fast' ||
          rule.label === 'load quickly' ||
          rule.label === 'high performance' ||
          rule.label === 'scalable') &&
        hasMetric
      ) {
        continue;
      }
      return rule.label;
    }
  }

  return null;
}

function findUnsupportedAssumptions(generatedText: string, sourceText: string): string[] {
  const found: string[] = [];
  const normalizedSource = normalizeTextForMatch(sourceText);

  for (const guard of ASSUMPTION_GUARDS) {
    if (guard.generatedPattern.test(generatedText) && !guard.sourceSupportPattern.test(normalizedSource)) {
      found.push(guard.label);
    }
  }

  return found;
}

function matchesAnyAmbiguity(
  evidence: string | null,
  title: string,
  ambiguities: AmbiguityItem[]
): AmbiguityItem | null {
  const normEvidence = evidence ? normalizeTextForMatch(evidence) : '';
  const normTitle = normalizeTextForMatch(title);

  for (const amb of ambiguities) {
    const normPhrase = normalizeTextForMatch(amb.phrase);
    if (!normPhrase || normPhrase.length < 3) continue;

    // Exact or substantial overlap with the requirement's evidence or title
    if (
      normEvidence &&
      (normEvidence === normPhrase ||
        normPhrase.includes(normEvidence) ||
        (normEvidence.includes(normPhrase) && normPhrase.length >= normEvidence.length * 0.45))
    ) {
      return amb;
    }

    if (normTitle && (normTitle === normPhrase || hasStrongTokenOverlap(normTitle, normPhrase, 0.7))) {
      return amb;
    }
  }

  return null;
}

function makeId(prefix: string, index: number): string {
  return `${prefix}-${index + 1}`;
}

export function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new InvalidAIOutputError('The analysis response was empty.');
  }

  try {
    return JSON.parse(trimmed);
  } catch {
    const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    if (fencedMatch && fencedMatch[1]) {
      try {
        return JSON.parse(fencedMatch[1].trim());
      } catch {
        throw new InvalidAIOutputError('The analysis response contained malformed JSON.');
      }
    }
    throw new InvalidAIOutputError('The analysis response was not valid JSON.');
  }
}

export interface AnalysisLanguageContext {
  requestedOutputLanguage?: OutputLanguagePreference;
}

export function validateAndNormalizeAnalysis(
  rawParsed: unknown,
  rawOriginalRequest: string,
  languageContext?: AnalysisLanguageContext
): AnalysisResult {
  const originalRequest = decodeHtmlEntities(rawOriginalRequest);

  if (!isPlainObject(rawParsed)) {
    throw new InvalidAIOutputError('The analysis output did not match the expected structure.');
  }
  if (!Array.isArray(rawParsed.requirements)) {
    throw new InvalidAIOutputError('Missing or invalid requirements list in analysis output.');
  }
  if (!Array.isArray(rawParsed.ambiguities)) {
    throw new InvalidAIOutputError('Missing or invalid ambiguities list in analysis output.');
  }
  if (!Array.isArray(rawParsed.clarificationQuestions)) {
    throw new InvalidAIOutputError(
      'Missing or invalid clarification questions list in analysis output.'
    );
  }
  if (!isPlainObject(rawParsed.projectBrief)) {
    throw new InvalidAIOutputError('Missing or invalid project brief in analysis output.');
  }
  if (!Array.isArray(rawParsed.deliverablesChecklist)) {
    throw new InvalidAIOutputError('Missing or invalid deliverables checklist in analysis output.');
  }

  // 0. Resolve detected & output languages (script check backs up model detection for Indic scripts)
  const requestedOutputLanguage: OutputLanguagePreference = normalizeOutputLanguagePreference(
    languageContext?.requestedOutputLanguage ?? 'auto'
  );
  const scriptLanguage = detectScriptLanguage(originalRequest);
  const modelDetectedLanguage = normalizeLanguageCode(rawParsed.detectedLanguage);
  const detectedLanguage: LanguageCode =
    scriptLanguage !== 'en' ? scriptLanguage : (modelDetectedLanguage ?? 'en');
  const outputLanguage: LanguageCode =
    requestedOutputLanguage === 'auto' ? detectedLanguage : requestedOutputLanguage;
  const applyEnglishLexicalGuards = detectedLanguage === 'en' && outputLanguage === 'en';

  const notes: string[] = [];
  let verifiedEvidenceCount = 0;
  let downgradedCount = 0;
  let strippedMissingEvidenceCount = 0;
  let unverifiedAmbiguitiesCount = 0;
  let deduplicatedQuestionsCount = 0;
  let filteredBriefItemsCount = 0;
  let downgradedDeliverablesCount = 0;

  // 1. Validate Ambiguities FIRST so requirements, brief, and checklist stay consistent with them
  const seenAmbKeys = new Set<string>();
  const ambiguities: AmbiguityItem[] = [];

  for (const rawItem of rawParsed.ambiguities) {
    if (!isPlainObject(rawItem)) continue;
    const phrase = safeString(rawItem.phrase, 300);
    const whyAmbiguous = safeString(rawItem.whyAmbiguous, 800);
    const clarificationNeeded = safeString(rawItem.clarificationNeeded, 800);
    if (!phrase || !whyAmbiguous) continue;

    const key = normalizeForDedup(phrase);
    if (!key || seenAmbKeys.has(key)) continue;
    seenAmbKeys.add(key);

    const evidenceVerified = isEvidenceInSource(phrase, originalRequest);
    let needsReview = false;
    let reviewReason: string | null = null;

    if (!evidenceVerified) {
      unverifiedAmbiguitiesCount += 1;
      needsReview = true;
      reviewReason = 'This phrase could not be matched verbatim in the original request.';
    }

    ambiguities.push({
      id: makeId('amb', ambiguities.length),
      phrase,
      whyAmbiguous,
      clarificationNeeded:
        clarificationNeeded || 'Request measurable criteria or concrete examples from the client.',
      evidenceVerified,
      needsReview,
      reviewReason,
    });

    if (ambiguities.length >= 40) break;
  }

  // 2. Validate Requirements (strict Confirmed vs Unclear vs Missing + anti-invention + ambiguity sync)
  const seenReqKeys = new Set<string>();
  const requirements: RequirementItem[] = [];

  for (const rawItem of rawParsed.requirements) {
    if (!isPlainObject(rawItem)) continue;
    const title = safeString(rawItem.title, 180);
    const detail = safeString(rawItem.detail, 1000);
    if (!title) continue;

    const rawCategory = safeString(rawItem.category, 40) as RequirementCategory;
    const category: RequirementCategory = VALID_CATEGORIES.has(rawCategory)
      ? rawCategory
      : 'Requirement';

    const dedupKey = `${category.toLowerCase()}::${normalizeForDedup(title)}`;
    if (seenReqKeys.has(dedupKey)) continue;
    seenReqKeys.add(dedupKey);

    const rawStatus = safeString(rawItem.status, 30) as RequirementStatus;
    let status: RequirementStatus = VALID_STATUSES.has(rawStatus) ? rawStatus : 'Unclear';
    let evidence = safeNullableString(rawItem.evidence, 600);
    let evidenceVerified = false;
    let needsReview = Boolean(rawItem.needsReview) || !VALID_STATUSES.has(rawStatus);
    let reviewReason = safeNullableString(rawItem.reviewReason, 400);

    if (!VALID_STATUSES.has(rawStatus)) {
      reviewReason =
        reviewReason ?? 'Classification label was invalid and defaulted to Unclear for review.';
    }

    if (status === 'Missing') {
      if (evidence !== null) {
        strippedMissingEvidenceCount += 1;
        evidence = null;
        needsReview = true;
        reviewReason =
          reviewReason ??
          'Removed unverified quote from a Missing item so no evidence is fabricated.';
      }
      evidenceVerified = false;
    } else if (status === 'Confirmed') {
      if (!evidence) {
        status = 'Unclear';
        evidenceVerified = false;
        needsReview = true;
        downgradedCount += 1;
        reviewReason =
          'Downgraded from Confirmed to Unclear because no supporting quote was provided.';
      } else if (!isEvidenceInSource(evidence, originalRequest)) {
        status = 'Unclear';
        evidenceVerified = false;
        needsReview = true;
        downgradedCount += 1;
        reviewReason =
          'Downgraded from Confirmed to Unclear because the quoted phrase could not be matched verbatim in the original request.';
      } else {
        evidenceVerified = true;

        // Check Priority 1: vague/subjective/unmeasurable terms cannot stay Confirmed
        const vagueQualifier = applyEnglishLexicalGuards
          ? findVagueQualifier(`${title} — ${evidence}`, category)
          : null;
        const matchingAmbiguity = matchesAnyAmbiguity(evidence, title, ambiguities);
        const unsupportedAssumptions = applyEnglishLexicalGuards
          ? findUnsupportedAssumptions(`${title} ${detail}`, originalRequest)
          : [];

        if (unsupportedAssumptions.length > 0) {
          status = 'Unclear';
          needsReview = true;
          downgradedCount += 1;
          reviewReason = `Downgraded to Unclear because the description mentions unrequested concept(s): ${unsupportedAssumptions.join(', ')}.`;
        } else if (vagueQualifier) {
          status = 'Unclear';
          needsReview = true;
          downgradedCount += 1;
          reviewReason = `Downgraded from Confirmed to Unclear because "${vagueQualifier}" is subjective or lacks measurable criteria.`;
        } else if (matchingAmbiguity) {
          status = 'Unclear';
          needsReview = true;
          downgradedCount += 1;
          reviewReason = `Downgraded from Confirmed to Unclear to stay consistent with the flagged ambiguity "${matchingAmbiguity.phrase}".`;
        } else {
          verifiedEvidenceCount += 1;
        }
      }
    } else {
      // Unclear
      if (evidence) {
        if (isEvidenceInSource(evidence, originalRequest)) {
          evidenceVerified = true;
          verifiedEvidenceCount += 1;
        } else {
          evidenceVerified = false;
          needsReview = true;
          reviewReason =
            reviewReason ??
            'The quoted phrase could not be matched verbatim in the original request. Please verify manually.';
        }
      } else {
        evidenceVerified = false;
        needsReview = true;
        reviewReason =
          reviewReason ?? 'No supporting quote was linked to this unclear item.';
      }
    }

    requirements.push({
      id: makeId('req', requirements.length),
      title,
      category,
      status,
      detail: detail || title,
      evidence,
      evidenceVerified,
      needsReview,
      reviewReason,
    });

    if (requirements.length >= 60) break;
  }

  const confirmedReqs = requirements.filter((r) => r.status === 'Confirmed');
  const unclearReqs = requirements.filter((r) => r.status === 'Unclear');
  const missingReqs = requirements.filter((r) => r.status === 'Missing');
  const hasExplicitResponsibilityInSource = RESPONSIBILITY_OWNERSHIP_PATTERN.test(originalRequest);
  const hasConfirmedResponsibilityReq = confirmedReqs.some(
    (r) => r.category === 'Responsibility'
  );
  const hasExplicitTechInSource = SPECIFIC_TECH_WORD_PATTERN.test(originalRequest);
  const hasConfirmedDeadlineReq = confirmedReqs.some((r) => r.category === 'Deadline');

  // Helper to check if a brief/checklist string conflicts with Unclear or Missing requirements
  const confirmedEvidenceSet = new Set(
    confirmedReqs
      .map((r) => (r.evidence ? normalizeTextForMatch(r.evidence) : ''))
      .filter(Boolean)
  );

  function conflictsWithUnresolved(text: string): RequirementItem | null {
    for (const req of unclearReqs) {
      if (hasStrongTokenOverlap(text, req.title, 0.65)) {
        return req;
      }
      if (req.evidence) {
        const normEv = normalizeTextForMatch(req.evidence);
        const matchesConfirmedEvidence =
          confirmedEvidenceSet.has(normEv) ||
          confirmedReqs.some((cr) => hasStrongTokenOverlap(text, cr.title, 0.65));
        if (!matchesConfirmedEvidence && hasStrongTokenOverlap(text, req.evidence, 0.75)) {
          return req;
        }
      }
    }
    for (const req of missingReqs) {
      if (hasStrongTokenOverlap(text, req.title, 0.75)) {
        return req;
      }
    }
    return null;
  }

  // 3. Validate & Prioritise Clarification Questions
  const seenQuestionKeys = new Set<string>();
  const clarificationQuestions: ClarificationQuestion[] = [];

  for (const rawItem of rawParsed.clarificationQuestions) {
    if (!isPlainObject(rawItem)) continue;
    const question = safeString(rawItem.question, 600);
    if (!question) continue;

    const qKey = normalizeForDedup(question);
    if (!qKey) continue;
    if (seenQuestionKeys.has(qKey)) {
      deduplicatedQuestionsCount += 1;
      continue;
    }
    seenQuestionKeys.add(qKey);

    const rawPriority = safeString(rawItem.priority, 20) as QuestionPriority;
    const priority: QuestionPriority = VALID_PRIORITIES.has(rawPriority) ? rawPriority : 'Medium';

    const rawImpact = safeString(rawItem.impactArea, 30) as ImpactArea;
    const impactArea: ImpactArea = VALID_IMPACT_AREAS.has(rawImpact) ? rawImpact : 'Scope';

    const rationale =
      safeString(rawItem.rationale, 500) ||
      'Helps resolve an unconfirmed requirement before estimating or starting development.';
    const relatedItem = safeNullableString(rawItem.relatedItem, 200);

    clarificationQuestions.push({
      id: makeId('q', clarificationQuestions.length),
      question: question.endsWith('?') ? question : `${question}?`,
      priority,
      impactArea,
      rationale,
      relatedItem,
      resolved: false,
      clientAnswer: '',
    });

    if (clarificationQuestions.length >= 40) break;
  }

  clarificationQuestions.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);

  // 4. Validate Project Brief (prevent invented requirements, enforce cross-section consistency)
  const rawBrief = rawParsed.projectBrief;
  const unresolvedSet = new Set<string>();
  const unresolvedDecisions: string[] = [];

  function addUnresolved(entry: string) {
    const cleaned = safeString(entry, 500);
    if (!cleaned) return;
    const key = normalizeForDedup(cleaned);
    if (!key || unresolvedSet.has(key)) return;
    unresolvedSet.add(key);
    unresolvedDecisions.push(cleaned);
  }

  for (const item of safeStringArray(rawBrief.unresolvedDecisions, 30, 500)) {
    addUnresolved(item);
  }

  function filterConfirmedBriefList(
    rawList: unknown,
    options: {
      allowVague?: boolean;
      requireResponsibilitySupport?: boolean;
      requireTechSupport?: boolean;
      sectionLabel: string;
    }
  ): string[] {
    const items = safeStringArray(rawList, 30, 500);
    const kept: string[] = [];

    for (const item of items) {
      if (item.toLowerCase() === 'to be confirmed') continue;

      const unsupported = applyEnglishLexicalGuards
        ? findUnsupportedAssumptions(item, originalRequest)
        : [];
      if (unsupported.length > 0) {
        filteredBriefItemsCount += 1;
        continue;
      }

      if (applyEnglishLexicalGuards && options.requireResponsibilitySupport) {
        if (!hasConfirmedResponsibilityReq && !hasExplicitResponsibilityInSource) {
          filteredBriefItemsCount += 1;
          continue;
        }
        // Reject generic invented client/developer assignment if not grounded in source verbs
        const matchesVerifiedResp = confirmedReqs.some(
          (r) => r.category === 'Responsibility' && hasStrongTokenOverlap(item, r.title, 0.45)
        );
        if (!matchesVerifiedResp && !RESPONSIBILITY_OWNERSHIP_PATTERN.test(item)) {
          filteredBriefItemsCount += 1;
          continue;
        }
      }

      if (applyEnglishLexicalGuards && options.requireTechSupport && !hasExplicitTechInSource) {
        filteredBriefItemsCount += 1;
        continue;
      }

      if (applyEnglishLexicalGuards && !options.allowVague) {
        const vague = findVagueQualifier(item);
        if (vague) {
          filteredBriefItemsCount += 1;
          addUnresolved(`${item} (needs measurable definition for "${vague}")`);
          continue;
        }
      }

      const conflictingReq = conflictsWithUnresolved(item);
      if (conflictingReq) {
        filteredBriefItemsCount += 1;
        addUnresolved(`${conflictingReq.title} (${conflictingReq.status.toLowerCase()})`);
        continue;
      }

      kept.push(item);
    }

    return kept;
  }

  const confirmedRequirements = filterConfirmedBriefList(rawBrief.confirmedRequirements, {
    sectionLabel: 'Confirmed requirements',
  });
  const objectives = filterConfirmedBriefList(rawBrief.objectives, {
    sectionLabel: 'Objectives',
  });
  const featuresAndFunctionality = filterConfirmedBriefList(rawBrief.featuresAndFunctionality, {
    sectionLabel: 'Features and functionality',
  });
  const deliverables = filterConfirmedBriefList(rawBrief.deliverables, {
    sectionLabel: 'Deliverables',
  });
  const technicalRequirements = filterConfirmedBriefList(rawBrief.technicalRequirements, {
    requireTechSupport: true,
    sectionLabel: 'Technical requirements',
  });
  const constraints = filterConfirmedBriefList(rawBrief.constraints, {
    sectionLabel: 'Constraints',
  });
  const responsibilities = filterConfirmedBriefList(rawBrief.responsibilities, {
    requireResponsibilitySupport: true,
    sectionLabel: 'Responsibilities',
  });

  // Ensure every Unclear requirement is surfaced in unresolvedDecisions (without inventing extras)
  for (const req of unclearReqs) {
    const alreadyCovered = unresolvedDecisions.some((d) => hasStrongTokenOverlap(d, req.title, 0.55));
    if (!alreadyCovered) {
      addUnresolved(req.title);
    }
  }

  // Timeline and deadlines: never treat vague urgency as a confirmed deadline
  let timelineAndDeadlines = safeString(rawBrief.timelineAndDeadlines, 600);
  if (!timelineAndDeadlines) {
    timelineAndDeadlines = 'To be confirmed';
  } else if (applyEnglishLexicalGuards && timelineAndDeadlines.toLowerCase() !== 'to be confirmed') {
    const vagueTimeline = findVagueQualifier(timelineAndDeadlines, 'Deadline');
    const hasDate = CONCRETE_DATE_PATTERN.test(timelineAndDeadlines);
    if ((vagueTimeline && !hasDate) || (!hasConfirmedDeadlineReq && !hasDate)) {
      const unclearDeadlineReq = unclearReqs.find((r) => r.category === 'Deadline');
      if (unclearDeadlineReq?.evidence && unclearDeadlineReq.evidenceVerified) {
        timelineAndDeadlines = `To be confirmed (client stated: "${unclearDeadlineReq.evidence}" — no firm date provided)`;
      } else if (vagueTimeline) {
        timelineAndDeadlines = `To be confirmed (requested timeframe "${vagueTimeline}" is unclear)`;
      } else {
        timelineAndDeadlines = 'To be confirmed';
      }
    }
  }

  // Overview validation: actively remove unsupported content or rebuild from verified details only
  let overview = safeString(rawBrief.overview, 1500) || 'To be confirmed';
  const overviewUnsupported =
    !applyEnglishLexicalGuards || overview.toLowerCase() === 'to be confirmed'
      ? []
      : findUnsupportedAssumptions(overview, originalRequest);
  if (overviewUnsupported.length > 0) {
    filteredBriefItemsCount += 1;
    const sentences = overview
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const cleanSentences = sentences.filter(
      (s) => findUnsupportedAssumptions(s, originalRequest).length === 0
    );

    if (cleanSentences.length > 0) {
      overview = cleanSentences.join(' ');
      notes.push(
        `Removed unsupported content from the project overview (${overviewUnsupported.join(', ')}) so only verified details remain.`
      );
    } else if (confirmedReqs.length > 0) {
      const verifiedTitles = confirmedReqs
        .slice(0, 5)
        .map((r) => r.title)
        .join(', ');
      const suffix =
        unclearReqs.length > 0 || missingReqs.length > 0
          ? ' Additional scope and unresolved details remain to be confirmed.'
          : '';
      overview = `Requested scope based strictly on confirmed details: ${verifiedTitles}.${suffix}`;
      notes.push(
        `Replaced project overview because it contained unsupported assumptions (${overviewUnsupported.join(', ')}). Rebuilt from confirmed requirements only.`
      );
    } else {
      overview = 'To be confirmed';
      notes.push(
        `Cleared project overview because it contained unsupported assumptions (${overviewUnsupported.join(', ')}) with no verified confirmed requirements to summarize.`
      );
    }
  }

  const suggestions = safeStringArray(rawBrief.suggestions, 20, 400);

  const projectBrief: ProjectBrief = {
    overview,
    objectives,
    confirmedRequirements,
    featuresAndFunctionality,
    deliverables,
    technicalRequirements,
    constraints,
    timelineAndDeadlines,
    responsibilities,
    unresolvedDecisions,
    suggestions,
  };

  // 5. Validate Deliverables Checklist (validate BOTH title AND description against source)
  const seenDelivKeys = new Set<string>();
  const deliverablesChecklist: DeliverableChecklistItem[] = [];

  for (const rawItem of rawParsed.deliverablesChecklist) {
    if (!isPlainObject(rawItem)) continue;
    const title = safeString(rawItem.title, 200);
    if (!title) continue;

    const dKey = normalizeForDedup(title);
    if (!dKey || seenDelivKeys.has(dKey)) continue;
    seenDelivKeys.add(dKey);

    const description = safeString(rawItem.description, 600);
    const rawStatus = safeString(rawItem.status, 30) as DeliverableStatus;
    let status: DeliverableStatus = VALID_DELIVERABLE_STATUSES.has(rawStatus)
      ? rawStatus
      : 'Needs Clarification';
    const evidence = safeNullableString(rawItem.evidence, 600);
    let evidenceVerified = false;
    let needsReview = false;
    let reviewReason: string | null = null;

    if (evidence) {
      evidenceVerified = isEvidenceInSource(evidence, originalRequest);
    }

    const combinedText = `${title} ${description}`;
    const unsupported = applyEnglishLexicalGuards
      ? findUnsupportedAssumptions(combinedText, originalRequest)
      : [];
    const vague = applyEnglishLexicalGuards
      ? (findVagueQualifier(title) ?? (evidence ? findVagueQualifier(evidence) : null))
      : null;
    const ambiguousMatch = matchesAnyAmbiguity(evidence, title, ambiguities);
    const conflictingReq = conflictsWithUnresolved(title);

    if (status === 'Confirmed') {
      if (!evidence || !evidenceVerified) {
        status = 'Needs Clarification';
        needsReview = true;
        downgradedDeliverablesCount += 1;
        reviewReason = 'No exact supporting phrase matched in the original request.';
      } else if (unsupported.length > 0) {
        status = 'Needs Clarification';
        needsReview = true;
        downgradedDeliverablesCount += 1;
        reviewReason = `Description mentions unrequested concept(s): ${unsupported.join(', ')}.`;
      } else if (vague) {
        status = 'Needs Clarification';
        needsReview = true;
        downgradedDeliverablesCount += 1;
        reviewReason = `Depends on vague or subjective term "${vague}".`;
      } else if (ambiguousMatch) {
        status = 'Needs Clarification';
        needsReview = true;
        downgradedDeliverablesCount += 1;
        reviewReason = `Linked to flagged ambiguity "${ambiguousMatch.phrase}".`;
      } else if (conflictingReq) {
        status = 'Needs Clarification';
        needsReview = true;
        downgradedDeliverablesCount += 1;
        reviewReason = `Aligned with ${conflictingReq.status.toLowerCase()} requirement "${conflictingReq.title}".`;
      }
    } else if (unsupported.length > 0) {
      needsReview = true;
      reviewReason = `Contains assumption(s) not explicitly stated in the request: ${unsupported.join(', ')}.`;
    } else if (evidence && !evidenceVerified) {
      needsReview = true;
      reviewReason = 'Quoted source text could not be matched verbatim.';
    }

    deliverablesChecklist.push({
      id: makeId('del', deliverablesChecklist.length),
      title,
      description: description || 'To be confirmed with the client.',
      status,
      evidence,
      evidenceVerified,
      completed: false,
      needsReview,
      reviewReason,
    });

    if (deliverablesChecklist.length >= 40) break;
  }

  // Build transparent validation summary notes
  if (downgradedCount > 0) {
    notes.push(
      `${downgradedCount} requirement${downgradedCount === 1 ? ' was' : 's were'} downgraded from Confirmed to Unclear due to missing/unmatched quotes, subjective wording, or unrequested assumptions.`
    );
  }
  if (strippedMissingEvidenceCount > 0) {
    notes.push(
      `Removed fabricated evidence quotes from ${strippedMissingEvidenceCount} Missing item${strippedMissingEvidenceCount === 1 ? '' : 's'}.`
    );
  }
  if (downgradedDeliverablesCount > 0) {
    notes.push(
      `${downgradedDeliverablesCount} deliverable${downgradedDeliverablesCount === 1 ? ' was' : 's were'} marked Requires clarification because its full description or linked requirement was not explicitly confirmed.`
    );
  }
  if (filteredBriefItemsCount > 0) {
    notes.push(
      `Filtered ${filteredBriefItemsCount} unsupported, ambiguous, or unconfirmed item${filteredBriefItemsCount === 1 ? '' : 's'} out of confirmed Project Brief sections.`
    );
  }
  if (unverifiedAmbiguitiesCount > 0) {
    notes.push(
      `${unverifiedAmbiguitiesCount} flagged phrase${unverifiedAmbiguitiesCount === 1 ? '' : 's'} could not be matched verbatim and should be checked manually.`
    );
  }
  if (deduplicatedQuestionsCount > 0) {
    notes.push(
      `Removed ${deduplicatedQuestionsCount} duplicate clarification question${deduplicatedQuestionsCount === 1 ? '' : 's'}.`
    );
  }

  const confirmedCount = confirmedReqs.length;
  const unclearCount = unclearReqs.length;
  const missingCount = missingReqs.length;
  const flaggedForReviewCount =
    requirements.filter((r) => r.needsReview).length +
    ambiguities.filter((a) => a.needsReview).length +
    deliverablesChecklist.filter((d) => d.needsReview).length;

  const validationSummary: ValidationSummary = {
    totalRequirements: requirements.length,
    confirmedCount,
    unclearCount,
    missingCount,
    verifiedEvidenceCount,
    downgradedCount,
    flaggedForReviewCount,
    strippedMissingEvidenceCount,
    unverifiedAmbiguitiesCount,
    deduplicatedQuestionsCount,
    filteredBriefItemsCount,
    downgradedDeliverablesCount,
    notes,
  };

  const suggestedTitle =
    safeString(rawParsed.suggestedTitle, 100) || 'Untitled Project Request';

  return {
    suggestedTitle,
    requirements,
    ambiguities,
    clarificationQuestions,
    projectBrief,
    deliverablesChecklist,
    validationSummary,
    analyzedAt: new Date().toISOString(),
    detectedLanguage,
    outputLanguage,
    requestedOutputLanguage,
  };
}
