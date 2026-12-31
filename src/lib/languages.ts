export type LanguageCode = 'en' | 'ta' | 'hi' | 'te' | 'ml' | 'kn';

export type OutputLanguagePreference = 'auto' | LanguageCode;

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  shortLabel: string;
  bcp47: string;
  indicFontFamily: string | null;
  docxCsFont: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    shortLabel: 'English',
    bcp47: 'en',
    indicFontFamily: null,
    docxCsFont: 'Calibri',
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    shortLabel: 'தமிழ் (Tamil)',
    bcp47: 'ta',
    indicFontFamily: '"Noto Sans Tamil"',
    docxCsFont: 'Noto Sans Tamil',
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    shortLabel: 'हिन्दी (Hindi)',
    bcp47: 'hi',
    indicFontFamily: '"Noto Sans Devanagari"',
    docxCsFont: 'Noto Sans Devanagari',
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    shortLabel: 'తెలుగు (Telugu)',
    bcp47: 'te',
    indicFontFamily: '"Noto Sans Telugu"',
    docxCsFont: 'Noto Sans Telugu',
  },
  {
    code: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    shortLabel: 'മലയാളം (Malayalam)',
    bcp47: 'ml',
    indicFontFamily: '"Noto Sans Malayalam"',
    docxCsFont: 'Noto Sans Malayalam',
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    shortLabel: 'ಕನ್ನಡ (Kannada)',
    bcp47: 'kn',
    indicFontFamily: '"Noto Sans Kannada"',
    docxCsFont: 'Noto Sans Kannada',
  },
] as const;

export const SUPPORTED_LANGUAGE_CODES: readonly LanguageCode[] = [
  'en',
  'ta',
  'hi',
  'te',
  'ml',
  'kn',
];

const LANGUAGE_MAP: Record<LanguageCode, LanguageOption> = SUPPORTED_LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<LanguageCode, LanguageOption>
);

const LANGUAGE_NAME_ALIASES: Record<string, LanguageCode> = {
  en: 'en',
  english: 'en',
  'en-us': 'en',
  'en-gb': 'en',
  'en-in': 'en',
  ta: 'ta',
  tamil: 'ta',
  'தமிழ்': 'ta',
  hi: 'hi',
  hindi: 'hi',
  'हिन्दी': 'hi',
  'हिंदी': 'hi',
  te: 'te',
  telugu: 'te',
  'తెలుగు': 'te',
  ml: 'ml',
  malayalam: 'ml',
  'മലയാളം': 'ml',
  kn: 'kn',
  kannada: 'kn',
  'ಕನ್ನಡ': 'kn',
};

const SCRIPT_RANGES: Array<{ code: LanguageCode; pattern: RegExp }> = [
  { code: 'ta', pattern: /[\u0B80-\u0BFF]/g },
  { code: 'hi', pattern: /[\u0900-\u097F]/g },
  { code: 'te', pattern: /[\u0C00-\u0C7F]/g },
  { code: 'ml', pattern: /[\u0D00-\u0D7F]/g },
  { code: 'kn', pattern: /[\u0C80-\u0CFF]/g },
];

const ANY_INDIC_SCRIPT_REGEX = /[\u0900-\u097F\u0B80-\u0DFF]/;

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && SUPPORTED_LANGUAGE_CODES.includes(value as LanguageCode);
}

export function isOutputLanguagePreference(value: unknown): value is OutputLanguagePreference {
  return value === 'auto' || isLanguageCode(value);
}

export function normalizeLanguageCode(value: unknown): LanguageCode | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.trim().toLowerCase();
  if (!cleaned) return null;
  return LANGUAGE_NAME_ALIASES[cleaned] ?? null;
}

export function normalizeOutputLanguagePreference(value: unknown): OutputLanguagePreference {
  if (typeof value !== 'string') return 'auto';
  const cleaned = value.trim().toLowerCase();
  if (!cleaned || cleaned === 'auto' || cleaned === 'same as input') return 'auto';
  return normalizeLanguageCode(cleaned) ?? 'auto';
}

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return LANGUAGE_MAP[code] ?? LANGUAGE_MAP.en;
}

export function getLanguageDisplayLabel(code: LanguageCode): string {
  const opt = getLanguageOption(code);
  return opt.code === 'en' ? opt.name : `${opt.nativeName} (${opt.name})`;
}

/**
 * Counts Unicode script characters to detect Tamil, Hindi (Devanagari), Telugu,
 * Malayalam, or Kannada input reliably, falling back to 'en' when no supported
 * Indic script dominates.
 */
export function detectScriptLanguage(text: string): LanguageCode {
  if (!text) return 'en';
  let bestCode: LanguageCode = 'en';
  let bestCount = 0;

  for (const { code, pattern } of SCRIPT_RANGES) {
    const matches = text.match(pattern);
    const count = matches ? matches.length : 0;
    if (count > bestCount) {
      bestCount = count;
      bestCode = code;
    }
  }

  return bestCount >= 2 ? bestCode : 'en';
}

export function hasIndicScript(text: string): boolean {
  return ANY_INDIC_SCRIPT_REGEX.test(text);
}

/**
 * Detects which Indic script fonts are needed to render arbitrary mixed text cleanly.
 */
export function getRequiredIndicFontFamilies(text: string): string[] {
  const families: string[] = [];
  for (const { code, pattern } of SCRIPT_RANGES) {
    pattern.lastIndex = 0;
    if (pattern.test(text)) {
      const opt = getLanguageOption(code);
      if (opt.indicFontFamily && !families.includes(opt.indicFontFamily)) {
        families.push(opt.indicFontFamily);
      }
    }
  }
  return families;
}

export function getDocxCsFont(textOrLanguage: LanguageCode, sampleText?: string): string {
  if (textOrLanguage !== 'en') {
    return getLanguageOption(textOrLanguage).docxCsFont;
  }
  if (sampleText) {
    const detected = detectScriptLanguage(sampleText);
    if (detected !== 'en') {
      return getLanguageOption(detected).docxCsFont;
    }
  }
  return 'Calibri';
}

export function getCanvasFontStack(language: LanguageCode, sampleText?: string): string {
  const parts: string[] = ['"DM Sans"'];
  const primaryFont = getLanguageOption(language).indicFontFamily;
  if (primaryFont) parts.push(primaryFont);
  if (sampleText) {
    for (const family of getRequiredIndicFontFamilies(sampleText)) {
      if (!parts.includes(family)) parts.push(family);
    }
  }
  for (const option of SUPPORTED_LANGUAGES) {
    if (option.indicFontFamily && !parts.includes(option.indicFontFamily)) {
      parts.push(option.indicFontFamily);
    }
  }
  parts.push('sans-serif');
  return parts.join(', ');
}
