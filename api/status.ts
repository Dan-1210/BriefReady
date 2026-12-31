import { isGeminiConfigured } from '../server/analyzer.ts';
import { MAX_INPUT_CHARS, MIN_INPUT_CHARS } from '../server/validation.ts';

interface VercelRequest {
  method?: string;
}

interface VercelResponse {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): void };
}

export default function handler(req: VercelRequest, res: VercelResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  res.status(200).json({
    configured: isGeminiConfigured(),
    maxInputChars: MAX_INPUT_CHARS,
    minInputChars: MIN_INPUT_CHARS,
  });
}
