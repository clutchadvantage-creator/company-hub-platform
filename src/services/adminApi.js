import {
  getAdminAuthHeaders,
  notifyAdminSessionInvalid,
} from "./adminSession";
import { buildApiUrl } from "./apiConfig";

const ADMIN_API_BASE_URL = buildApiUrl("/api/admin");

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

export async function loginAdmin(name, password) {
  return requestJson(
    `${ADMIN_API_BASE_URL}/login`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        password,
      }),
    },
    "Unable to sign in to the admin workspace.",
  );
}

export async function changeAdminPassword({
  name,
  currentPassword,
  newPassword,
}) {
  return requestJson(
    `${ADMIN_API_BASE_URL}/password`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAdminAuthHeaders(),
      },
      body: JSON.stringify({
        name,
        currentPassword,
        newPassword,
      }),
    },
    "Unable to change the admin password right now.",
  );
}

export async function fetchAdminLogs(limit = 80) {
  return requestJson(
    `${ADMIN_API_BASE_URL}/logs?limit=${limit}`,
    {
      headers: {
        ...getAdminAuthHeaders(),
      },
    },
    "Unable to load the admin activity log.",
  );
}

export async function downloadAdminBackup() {
  const response = await fetch(`${ADMIN_API_BASE_URL}/backup`, {
    headers: {
      ...getAdminAuthHeaders(),
    },
  });

  if (!response.ok) {
    const responseText = await response.text();
    let responseBody = null;

    if (responseText) {
      try {
        responseBody = JSON.parse(responseText);
      } catch {
        responseBody = null;
      }
    }

    if (response.status === 401) {
      notifyAdminSessionInvalid();
    }

    throw new Error(
      responseBody?.detail ||
        responseBody?.message ||
        "Unable to download the backup right now.",
    );
  }

  const contentDisposition = response.headers.get("content-disposition") || "";
  const matchedFileName = contentDisposition.match(/filename="?([^"]+)"?/i);
  const fileName = matchedFileName?.[1] || "internal-company-hub-backup.zip";

  return {
    blob: await response.blob(),
    fileName,
  };
}
