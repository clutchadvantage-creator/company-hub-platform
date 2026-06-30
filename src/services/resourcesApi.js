import {
  getAdminAuthHeaders,
  notifyAdminSessionInvalid,
} from "./adminSession";
import { buildApiUrl } from "./apiConfig";

const RESOURCES_API_BASE_URL = buildApiUrl("/api/resources");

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

async function fetchCollection(endpoint, fallbackMessage) {
  return requestJson(
    `${RESOURCES_API_BASE_URL}/${endpoint}`,
    undefined,
    fallbackMessage,
  );
}

async function createCollectionItem(endpoint, payload, fallbackMessage) {
  return requestJson(
    `${RESOURCES_API_BASE_URL}/${endpoint}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAdminAuthHeaders(),
      },
      body: JSON.stringify(payload),
    },
    fallbackMessage,
  );
}

async function updateCollectionItem(endpoint, itemId, payload, fallbackMessage) {
  return requestJson(
    `${RESOURCES_API_BASE_URL}/${endpoint}/${itemId}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...getAdminAuthHeaders(),
      },
      body: JSON.stringify(payload),
    },
    fallbackMessage,
  );
}

async function deleteCollectionItem(endpoint, itemId, fallbackMessage) {
  return requestJson(
    `${RESOURCES_API_BASE_URL}/${endpoint}/${itemId}`,
    {
      method: "DELETE",
      headers: {
        ...getAdminAuthHeaders(),
      },
    },
    fallbackMessage,
  );
}

export function fetchSdsLibrary() {
  return fetchCollection("sds", "Unable to load the SDS library.");
}

export function uploadSdsDocument({ productName, manufacturer, category, file }) {
  return requestJson(
    `${RESOURCES_API_BASE_URL}/sds/upload`,
    {
      method: "POST",
      headers: {
        "X-File-Name": file?.name || "",
        "X-Product-Name": productName || "",
        "X-Manufacturer": manufacturer || "",
        "X-Category": category || "",
        ...getAdminAuthHeaders(),
      },
      body: file,
    },
    "Unable to upload the SDS document right now.",
  );
}

export function updateSdsEntry(itemId, payload) {
  return updateCollectionItem(
    "sds",
    itemId,
    payload,
    "Unable to update the SDS entry right now.",
  );
}

export function deleteSdsEntry(itemId) {
  return deleteCollectionItem(
    "sds",
    itemId,
    "Unable to delete the SDS entry right now.",
  );
}

export function fetchCompanyDirectory() {
  return fetchCollection("directory", "Unable to load the company directory.");
}

export function createCompanyDirectoryEntry(payload) {
  return createCollectionItem(
    "directory",
    payload,
    "Unable to add the directory entry right now.",
  );
}

export function updateCompanyDirectoryEntry(itemId, payload) {
  return updateCollectionItem(
    "directory",
    itemId,
    payload,
    "Unable to update the directory entry right now.",
  );
}

export function deleteCompanyDirectoryEntry(itemId) {
  return deleteCollectionItem(
    "directory",
    itemId,
    "Unable to delete the directory entry right now.",
  );
}

export function fetchHolidayCalendar() {
  return fetchCollection("holidays", "Unable to load the holiday calendar.");
}

export function createHolidayEntry(payload) {
  return createCollectionItem(
    "holidays",
    payload,
    "Unable to add the holiday entry right now.",
  );
}

export function updateHolidayEntry(itemId, payload) {
  return updateCollectionItem(
    "holidays",
    itemId,
    payload,
    "Unable to update the holiday entry right now.",
  );
}

export function deleteHolidayEntry(itemId) {
  return deleteCollectionItem(
    "holidays",
    itemId,
    "Unable to delete the holiday entry right now.",
  );
}

export function fetchToolEmergencyContacts() {
  return fetchCollection(
    "emergency-contacts",
    "Unable to load the emergency contacts.",
  );
}

export function createToolEmergencyContact(payload) {
  return createCollectionItem(
    "emergency-contacts",
    payload,
    "Unable to add the emergency contact right now.",
  );
}

export function updateToolEmergencyContact(itemId, payload) {
  return updateCollectionItem(
    "emergency-contacts",
    itemId,
    payload,
    "Unable to update the emergency contact right now.",
  );
}

export function deleteToolEmergencyContact(itemId) {
  return deleteCollectionItem(
    "emergency-contacts",
    itemId,
    "Unable to delete the emergency contact right now.",
  );
}

export function fetchPpeMatrix() {
  return fetchCollection("ppe-matrix", "Unable to load the PPE matrix.");
}

export function createPpeMatrixEntry(payload) {
  return createCollectionItem(
    "ppe-matrix",
    payload,
    "Unable to add the PPE matrix entry right now.",
  );
}

export function updatePpeMatrixEntry(itemId, payload) {
  return updateCollectionItem(
    "ppe-matrix",
    itemId,
    payload,
    "Unable to update the PPE matrix entry right now.",
  );
}

export function deletePpeMatrixEntry(itemId) {
  return deleteCollectionItem(
    "ppe-matrix",
    itemId,
    "Unable to delete the PPE matrix entry right now.",
  );
}

export function fetchMaterialReferenceGuide() {
  return fetchCollection(
    "materials",
    "Unable to load the material reference guide.",
  );
}

export function createMaterialReference(payload) {
  return createCollectionItem(
    "materials",
    payload,
    "Unable to add the material reference right now.",
  );
}

export function updateMaterialReference(itemId, payload) {
  return updateCollectionItem(
    "materials",
    itemId,
    payload,
    "Unable to update the material reference right now.",
  );
}

export function deleteMaterialReference(itemId) {
  return deleteCollectionItem(
    "materials",
    itemId,
    "Unable to delete the material reference right now.",
  );
}
