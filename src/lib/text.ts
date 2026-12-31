/**
 * Safely decodes HTML entities (numeric decimal, numeric hex, and common named entities)
 * into plain UTF-8 text without touching the DOM or invoking innerHTML.
 *
 * Designed strictly for rendering untrusted plain text safely inside React text nodes.
 */
const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  copy: '©',
  reg: '®',
  trade: '™',
  euro: '€',
  pound: '£',
  yen: '¥',
  cent: '¢',
  deg: '°',
  times: '×',
  divide: '÷',
  plusmn: '±',
  middot: '·',
  bull: '•',
};

const ENTITY_PATTERN = /&(?:#x([0-9a-fA-F]{1,6})|#([0-9]{1,7})|([a-zA-Z]{2,10}));/g;

function decodeOnce(input: string): string {
  return input.replace(ENTITY_PATTERN, (fullMatch, hex?: string, dec?: string, named?: string) => {
    if (hex !== undefined) {
      const codePoint = Number.parseInt(hex, 16);
      if (isSafeCodePoint(codePoint)) {
        return String.fromCodePoint(codePoint);
      }
      return fullMatch;
    }

    if (dec !== undefined) {
      const codePoint = Number.parseInt(dec, 10);
      if (isSafeCodePoint(codePoint)) {
        return String.fromCodePoint(codePoint);
      }
      return fullMatch;
    }

    if (named !== undefined) {
      const replacement = NAMED_ENTITIES[named.toLowerCase()];
      if (replacement !== undefined) {
        return replacement;
      }
    }

    return fullMatch;
  });
}

function isSafeCodePoint(codePoint: number): boolean {
  if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff) {
    return false;
  }
  // Skip ASCII control chars except tab (9), LF (10), and CR (13)
  if (codePoint < 32 && codePoint !== 9 && codePoint !== 10 && codePoint !== 13) {
    return false;
  }
  // Skip UTF-16 surrogates
  if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
    return false;
  }
  return true;
}

export function decodeHtmlEntities(input: string): string {
  if (!input || !input.includes('&')) {
    return input;
  }
  // Handle single or accidentally double-encoded entities (bounded to 2 passes)
  const firstPass = decodeOnce(input);
  if (firstPass === input || !firstPass.includes('&')) {
    return firstPass;
  }
  return decodeOnce(firstPass);
}
