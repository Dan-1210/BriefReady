import type { AnalysisResult, ApiErrorResponse, ApiStatusResponse } from '../types';
import type { OutputLanguagePreference } from './languages';

export class AnalysisApiError extends Error {
  code: ApiErrorResponse['code'];
  retryable: boolean;
  details?: string;

  constructor(payload: ApiErrorResponse) {
    super(payload.error);
    this.name = 'AnalysisApiError';
    this.code = payload.code;
    this.retryable = payload.retryable;
    this.details = payload.details;
  }
}

export async function fetchApiStatus(): Promise<ApiStatusResponse> {
  const response = await fetch('/api/status', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error('Unable to check server configuration status.');
  }

  return (await response.json()) as ApiStatusResponse;
}

export async function runRequestAnalysis(
  requestText: string,
  signal?: AbortSignal,
  outputLanguage: OutputLanguagePreference = 'auto'
): Promise<AnalysisResult> {
  let response: Response;
  try {
    response = await fetch('/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ requestText, outputLanguage }),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new AnalysisApiError({
      error: 'Could not reach the BriefReady backend server.',
      code: 'NETWORK_ERROR',
      retryable: true,
      details: 'Check your network connection and verify that the server is running.',
    });
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new AnalysisApiError({
      error: 'The server returned an unexpected non-JSON response.',
      code: 'INVALID_AI_OUTPUT',
      retryable: true,
      details: 'Please try again.',
    });
  }

  if (!response.ok) {
    const errPayload = data as Partial<ApiErrorResponse>;
    throw new AnalysisApiError({
      error:
        typeof errPayload?.error === 'string'
          ? errPayload.error
          : 'The analysis could not be completed.',
      code: errPayload?.code ?? 'SERVER_ERROR',
      retryable: errPayload?.retryable ?? true,
      details: typeof errPayload?.details === 'string' ? errPayload.details : undefined,
    });
  }

  return data as AnalysisResult;
}
