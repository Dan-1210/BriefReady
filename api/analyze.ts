import { analyzeClientRequest } from '../server/analyzer.ts';

interface VercelRequest {
  method?: string;
  body?: unknown;
}

interface VercelResponse {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): void };
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      error: 'Method not allowed.',
      code: 'INVALID_INPUT',
      retryable: false,
    });
    return;
  }

  let payload: unknown = req.body;
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload);
    } catch {
      res.status(400).json({
        error: 'Invalid JSON payload sent to the server.',
        code: 'INVALID_INPUT',
        retryable: false,
      });
      return;
    }
  }

  const rawRequest =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>).requestText
      : undefined;
  const rawOutputLanguage =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>).outputLanguage
      : undefined;

  const result = await analyzeClientRequest(rawRequest, rawOutputLanguage);
  if (result.ok) {
    res.status(200).json(result.data);
    return;
  }

  res.status(result.status).json(result.body);
}
