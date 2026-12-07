export class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }
export async function api<T>(path: string, options: RequestInit = {}, csrf = ''): Promise<T> {
  const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, ...options.headers } });
  const text = await response.text();
  let data: unknown;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!response.ok) {
    const message = data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
      ? data.error : `The server could not complete this request (HTTP ${response.status}). Please try again or contact your administrator.`;
    throw new ApiError(message, response.status);
  }
  if (data === null) throw new ApiError('The server returned an invalid response. Please try again.', response.status);
  return data as T;
}
