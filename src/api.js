// The sign-in token is in a cookie that the browser sends by itself and JavaScript cannot read.
// This number changes at every sign-in and sign-out, so a late answer to an earlier session can be ignored.
let session = 0;
export const currentSession = () => session;

// Spring Security's SPA CSRF handler masks the XSRF-TOKEN cookie with XOR and returns that value in the
// X-XSRF-TOKEN response header. Only that masked value is accepted back; the raw cookie is never a valid header.
// Fetch a fresh masked token with a GET when we have none or after a CSRF rejection.
let csrf = null;
export const newSession = () => { session += 1; csrf = null; };
const rememberCsrf = res => {
  const headerToken = res.headers.get('X-XSRF-TOKEN');
  if (headerToken) csrf = headerToken;
};
const refreshCsrf = async () => {
  try {
    const res = await fetch('/api/me', { method: 'GET', credentials: 'include' });
    rememberCsrf(res);
  } catch { /* the caller reports the connection error */ }
  return csrf;
};
const csrfRejected = data => data?.message === 'This page is out of date. Refresh it and try again.';

export class ApiError extends Error {
  constructor(status, message, errors = []) { super(message); this.status = status; this.errors = errors; }
}

// The auth context listens here, so an expired token or changed permissions are noticed from any screen.
let handlers = {};
export const setApiHandlers = next => { handlers = next; };

const FALLBACK = { 401: 'Sign in to continue.', 403: "You don't have access to this.", 404: 'Not found.', 429: 'Too many requests. Try again shortly.' };

// auth: false is for requests that may be refused without ending the session, such as signing in.
export async function request(path, { method = 'GET', body, auth = true } = {}) {
  const startedIn = session;
  const send = token => {
    const headers = {};
    if (method !== 'GET' && token) headers['X-XSRF-TOKEN'] = token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    return fetch(path, {
      method, headers, credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  };
  const read = async res => ({ res, data: await res.json().catch(() => null) });

  let sent = method === 'GET' ? '' : (csrf || await refreshCsrf() || ''); let res; let data;
  try {
    ({ res, data } = await read(await send(sent)));
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  rememberCsrf(res);

  // A CSRF-denied response stops before the token header filter, so get a fresh token with a GET and retry once.
  if (res.status === 403 && csrfRejected(data)) {
    const fresh = await refreshCsrf();
    if (fresh && fresh !== sent) {
      sent = fresh;
      try {
        ({ res, data } = await read(await send(sent)));
      } catch {
        throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
      }
      rememberCsrf(res);
    }
  }

  if (res.ok) return data;

  if (auth && startedIn === session) {
    if (res.status === 401) { csrf = null; handlers.onExpired?.(); }
    if (res.status === 403) handlers.onForbidden?.();
  }
  // 503 says what is not available, such as file storage.
  const message = res.status >= 500 && !(res.status === 503 && data?.message) ? 'The server could not answer. Try again in a moment.' : data?.message || FALLBACK[res.status] || 'Something went wrong.';
  throw new ApiError(res.status, message, data?.errors);
}
