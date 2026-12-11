const TOKEN_KEY = "parkguard_jwt";
const USER_KEY = "parkguard_user";
const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getSavedUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuth(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  health: () => apiFetch("/api/health"),
  login: (email, password) =>
    apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    }),
  register: (email, password, role) =>
    apiFetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, role })
    }),
  getBays: () => apiFetch("/api/bays"),
  getBayHistory: (id, limit = 40) => apiFetch(`/api/bays/${id}/history?limit=${limit}`),
  getIncidents: () => apiFetch("/api/incidents"),
  acknowledgeIncident: (id) =>
    apiFetch(`/api/incidents/${id}/ack`, {
      method: "PATCH"
    }),
  runDemoScenario: (scenario) =>
    apiFetch(`/api/demo/${encodeURIComponent(scenario)}`, {
      method: "POST"
    }),
  sendPhoneLocation: (payload) =>
    apiFetch("/api/phone-location", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  sendTelegramAlert: (payload) =>
    apiFetch("/api/phone-location/telegram-preview", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  getTelegramStatus: () => apiFetch("/api/phone-location/telegram-status"),
  getSystemCloud: () => apiFetch("/api/system/cloud")
};
