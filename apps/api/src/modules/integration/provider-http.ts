export class ProviderError extends Error {
  constructor(readonly code: string, readonly retryable = false, readonly outcomeUnknown = false) {
    super(code);
  }
}

export function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export async function providerJson(url: URL, init: RequestInit, write = false): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000), redirect: 'error' });
  } catch {
    throw new ProviderError('PROVIDER_CONNECTION_ERROR', !write, write);
  }
  if (!response.ok) {
    const retryable = response.status === 429 || (!write && (response.status >= 500 || response.status === 408));
    throw new ProviderError(`PROVIDER_HTTP_${response.status}`, retryable, write && (response.status >= 500 || response.status === 408));
  }
  try {
    return await response.json() as unknown;
  } catch {
    throw new ProviderError('PROVIDER_RESPONSE_INVALID', !write, write);
  }
}

export function providerEndpoint(base: URL, path: string): URL {
  return new URL(path, base);
}
