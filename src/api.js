import { API_BASE_URL } from './constant';

// The sign-in token is in a cookie that the browser sends by itself and JavaScript cannot read.
// This number changes at every sign-in and sign-out, so a late answer to an earlier session can be ignored.
let session = 0;
export const currentSession = () => session;
export const newSession = () => { session += 1; };

// The backend sets this second cookie. Sending its value back proves that a change comes from this site.
const csrfToken = () => document.cookie.split('; ').find(c => c.startsWith('XSRF-TOKEN='))?.slice('XSRF-TOKEN='.length);

export class ApiError extends Error {
  constructor(status, message, errors = []) { super(message); this.status = status; this.errors = errors; }
}

// The auth context listens here, so an expired token or changed permissions are noticed from any screen.
let handlers = {};
export const setApiHandlers = next => { handlers = next; };

const FALLBACK = { 401: 'Sign in to continue.', 403: "You don't have access to this.", 404: 'Not found.', 429: 'Too many requests. Try again shortly.' };

// auth: false is for requests that may be refused without ending the session, such as signing in.
export async function request(path, { method = 'GET', body, auth = true } = {}) {
  const startedIn = session; const headers = {};
  if (method !== 'GET' && csrfToken()) headers['X-XSRF-TOKEN'] = decodeURIComponent(csrfToken());
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (res.ok) return data;

  if (auth && startedIn === session) {
    if (res.status === 401) handlers.onExpired?.();
    if (res.status === 403) handlers.onForbidden?.();
  }
  // 503 says what is not available, such as file storage.
  const message = res.status >= 500 && !(res.status === 503 && data?.message) ? 'The server could not answer. Try again in a moment.' : data?.message || FALLBACK[res.status] || 'Something went wrong.';
  throw new ApiError(res.status, message, data?.errors);
}
