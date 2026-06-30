import {
  getAdminAuthHeaders,
  notifyAdminSessionInvalid,
} from "./adminSession";
import { buildApiUrl } from "./apiConfig";

const DASHBOARD_API_BASE_URL = buildApiUrl("/api/dashboard");

async function requestJson(url, options = {}, fallbackMessage) {
  const response = await fetch(url, options);
  const responseText = await response.text();
  let responseBody = null;

  if (responseText) {
    try {
      responseBody = JSON.parse(responseText);
    } catch {
      responseBody = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401) {
      notifyAdminSessionInvalid();
    }

    throw new Error(
      responseBody?.detail || responseBody?.message || fallbackMessage,
    );
  }

  return responseBody;
}

export async function fetchDashboardAdminConfig() {
  return requestJson(
    `${DASHBOARD_API_BASE_URL}/admin-config`,
    {
      headers: {
        ...getAdminAuthHeaders(),
      },
    },
    "Unable to load dashboard settings.",
  );
}

export async function updateDashboardAdminConfig(data) {
  return requestJson(
    `${DASHBOARD_API_BASE_URL}/admin-config`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...getAdminAuthHeaders(),
      },
      body: JSON.stringify(data),
    },
    "Unable to save dashboard settings.",
  );
}

export async function uploadDashboardResourceFile(file) {
  return requestJson(
    `${DASHBOARD_API_BASE_URL}/resources/upload`,
    {
      method: "POST",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
        "X-File-Name": file.name,
        ...getAdminAuthHeaders(),
      },
      body: file,
    },
    "Unable to upload resource file.",
  );
}
