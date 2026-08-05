export class ApiError extends Error {
  status: number;
  issues?: unknown;
  constructor(status: number, message: string, issues?: unknown) {
    super(message);
    this.status = status;
    this.issues = issues;
  }
}

/** Thin fetch wrapper: same-origin, cookie-based session, JSON in/out. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const body = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      (body && typeof body === 'object' && 'error' in body ? String(body.error) : null) ??
        `Request failed with status ${response.status}`,
      body && typeof body === 'object' && 'issues' in body ? body.issues : undefined,
    );
  }

  return body as T;
}
