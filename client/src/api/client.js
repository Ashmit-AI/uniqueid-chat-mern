const TOKEN_STORAGE_KEY = 'cipherid_auth_token';
const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

/**
 * Use sessionStorage so separate browser tabs can stay signed into different accounts
 * simultaneously while refreshing a tab still preserves its session.
 */
export function getStoredToken() {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

export function setStoredToken(token) {
  if (token) {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const activeToken = token ?? getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
  };

  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  const response = await fetch(`${API_ORIGIN}/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return data;
}
