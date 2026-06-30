import {
  getAdminAuthHeaders,
  notifyAdminSessionInvalid,
} from "./adminSession";
import { buildApiUrl } from "./apiConfig";

const FORMS_API_BASE_URL = buildApiUrl("/api/forms");

export const REQUEST_STATUSES = [
  "New",
  "In Review",
  "Completed",
  "Rejected",
];

function buildQueryString(filters = {}) {
  const searchParams = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    const normalizedValue = Array.isArray(value) ? value.join(",") : value;

    if (normalizedValue !== "" && normalizedValue !== null && normalizedValue !== undefined) {
      searchParams.set(key, normalizedValue);
    }
  });

  const queryString = searchParams.toString();
  return queryString ? `?${queryString}` : "";
}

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

export async function submitForm(formType, values) {
  return requestJson(
    `${FORMS_API_BASE_URL}/submit`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        formType,
        ...values,
      }),
    },
    "Unable to submit the form right now.",
  );
}

export async function fetchSubmissions(filters = {}) {
  return requestJson(
    `${FORMS_API_BASE_URL}/submissions${buildQueryString(filters)}`,
    {
      headers: {
        ...getAdminAuthHeaders(),
      },
    },
    "Unable to load request submissions.",
  );
}

export async function fetchSubmissionById(submissionId) {
  return requestJson(
    `${FORMS_API_BASE_URL}/submissions/${submissionId}`,
    {
      headers: {
        ...getAdminAuthHeaders(),
      },
    },
    "Unable to load request details.",
  );
}

export async function fetchSubmissionImpactSummary() {
  return requestJson(
    `${FORMS_API_BASE_URL}/submissions/impact-summary`,
    undefined,
    "Unable to load document impact metrics.",
  );
}

export async function updateSubmissionStatus(submissionId, status) {
  return requestJson(
    `${FORMS_API_BASE_URL}/submissions/${submissionId}/status`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...getAdminAuthHeaders(),
      },
      body: JSON.stringify({ status }),
    },
    "Unable to update the request status.",
  );
}

export async function acknowledgeSubmission(submissionId) {
  return requestJson(
    `${FORMS_API_BASE_URL}/submissions/${submissionId}/acknowledge`,
    {
      method: "PUT",
      headers: {
        ...getAdminAuthHeaders(),
      },
    },
    "Unable to acknowledge the request right now.",
  );
}

export async function updateSubmission(submissionId, payload) {
  return requestJson(
    `${FORMS_API_BASE_URL}/submissions/${submissionId}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...getAdminAuthHeaders(),
      },
      body: JSON.stringify(payload),
    },
    "Unable to update the submitted form right now.",
  );
}
