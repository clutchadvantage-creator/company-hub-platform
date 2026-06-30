import {
  getAdminAuthHeaders,
  notifyAdminSessionInvalid,
} from "./adminSession";
import { buildApiUrl } from "./apiConfig";

const DOCUMENTS_API_BASE_URL = buildApiUrl("/api/documents");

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

export function fetchDepartmentDocuments() {
  return requestJson(
    `${DOCUMENTS_API_BASE_URL}/`,
    undefined,
    "Unable to load department documents.",
  );
}

export function createDocumentDepartment(payload) {
  return requestJson(
    `${DOCUMENTS_API_BASE_URL}/departments`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAdminAuthHeaders(),
      },
      body: JSON.stringify(payload),
    },
    "Unable to create the document department right now.",
  );
}

export function updateDocumentDepartment(departmentId, payload) {
  return requestJson(
    `${DOCUMENTS_API_BASE_URL}/departments/${departmentId}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...getAdminAuthHeaders(),
      },
      body: JSON.stringify(payload),
    },
    "Unable to update the document department right now.",
  );
}

export function deleteDocumentDepartment(departmentId) {
  return requestJson(
    `${DOCUMENTS_API_BASE_URL}/departments/${departmentId}`,
    {
      method: "DELETE",
      headers: {
        ...getAdminAuthHeaders(),
      },
    },
    "Unable to delete the document department right now.",
  );
}

export function uploadDepartmentDocument({
  title,
  department,
  description,
  file,
}) {
  return requestJson(
    `${DOCUMENTS_API_BASE_URL}/upload`,
    {
      method: "POST",
      headers: {
        "X-Document-Title": title || "",
        "X-Document-Department": department || "",
        "X-Document-Description": description || "",
        "X-File-Name": file?.name || "",
        ...getAdminAuthHeaders(),
      },
      body: file,
    },
    "Unable to upload the department document right now.",
  );
}

export function updateDepartmentDocument(itemId, payload) {
  return requestJson(
    `${DOCUMENTS_API_BASE_URL}/${itemId}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...getAdminAuthHeaders(),
      },
      body: JSON.stringify(payload),
    },
    "Unable to update the department document right now.",
  );
}

export function replaceDepartmentDocumentFile(itemId, file) {
  return requestJson(
    `${DOCUMENTS_API_BASE_URL}/${itemId}/replace-file`,
    {
      method: "POST",
      headers: {
        "X-File-Name": file?.name || "",
        ...getAdminAuthHeaders(),
      },
      body: file,
    },
    "Unable to replace the document file right now.",
  );
}

export function deleteDepartmentDocument(itemId) {
  return requestJson(
    `${DOCUMENTS_API_BASE_URL}/${itemId}`,
    {
      method: "DELETE",
      headers: {
        ...getAdminAuthHeaders(),
      },
    },
    "Unable to delete the department document right now.",
  );
}
