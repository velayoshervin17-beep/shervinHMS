// The sign-in token is in a cookie that the browser sends by itself and JavaScript cannot read.
// This number changes at every sign-in and sign-out, so a late answer to an earlier session can be ignored.
let session = 0;
export const currentSession = () => session;

// The backend sets an XSRF-TOKEN cookie and also echoes the current CSRF token in the X-XSRF-TOKEN
// response header. Preferring the header keeps the token in sync even when the cookie belongs to another
// origin or rotates between two steps of a flow (such as requesting upload links and completing them).
let csrf = null;
export const newSession = () => { session += 1; csrf = null; };
const csrfFromCookie = () => document.cookie.split('; ').find(c => c.startsWith('XSRF-TOKEN='))?.slice('XSRF-TOKEN='.length);
const csrfToken = () => decodeURIComponent(csrf || csrfFromCookie() || '');
const rememberCsrf = res => {
  const headerToken = res.headers.get('X-XSRF-TOKEN');
  if (headerToken) csrf = headerToken;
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

  let sent = csrfToken(); let res; let data;
  try {
    ({ res, data } = await read(await send(sent)));
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  rememberCsrf(res);

  // If the token rotated between requests, the failed response carries a fresh one. Retry once with it
  // before treating the call as a permission denial.
  if (res.status === 403 && csrfRejected(data)) {
    const fresh = res.headers.get('X-XSRF-TOKEN');
    if (fresh && fresh !== sent) {
      csrf = fresh; sent = fresh;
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
