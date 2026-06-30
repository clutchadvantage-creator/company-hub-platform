const ADMIN_SESSION_STORAGE_KEY = "internal-company-hub-admin-session";
export const ADMIN_SESSION_INVALID_EVENT =
  "internal-company-hub-admin-session-invalid";

export function getStoredAdminSession() {
  if (typeof window === "undefined") {
    return null;
  }

  const rawValue = window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);

  if (!rawValue) {
    return null;
  }

  try {
    return JSON.parse(rawValue);
  } catch {
    window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
    return null;
  }
}

export function saveAdminSession(session) {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.setItem(
    ADMIN_SESSION_STORAGE_KEY,
    JSON.stringify(session),
  );
}

export function clearAdminSession() {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
}

export function getAdminAuthHeaders() {
  const session = getStoredAdminSession();

  if (!session?.token) {
    return {};
  }

  return {
    "X-Admin-Token": session.token,
  };
}

export function notifyAdminSessionInvalid() {
  if (typeof window === "undefined") {
    return;
  }

  clearAdminSession();
  window.dispatchEvent(new CustomEvent(ADMIN_SESSION_INVALID_EVENT));
}
