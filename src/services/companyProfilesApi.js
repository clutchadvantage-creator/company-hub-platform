import { buildApiUrl } from "./apiConfig";

const COMPANY_PROFILES_API_BASE_URL = buildApiUrl("/api/company-profiles");

export const DEFAULT_COMPANY_PROFILE = {
  id: "default-profile",
  profileName: "Default",
  companyName: "Company Hub",
  appName: "Internal Hub",
  primaryColor: "#000000",
  secondaryColor: "#ffffff",
  accentColor: "#9ca3af",
  warningColor: "#d1d5db",
  backgroundColor: "#0a0a0a",
  panelColor: "rgba(24,24,27,0.94)",
  textColor: "#ffffff",
  sparkPrimaryColor: "#ffffff",
  sparkSecondaryColor: "#9ca3af",
  sparkTertiaryColor: "#d1d5db",
  backgroundOverlayStartColor: "#000000",
  backgroundOverlayEndColor: "#1f1f1f",
  logoPath: "",
  logoUrl: "",
  backgroundImagePath: "",
  backgroundImageUrl: "",
};

export function normalizeCompanyProfile(profile) {
  return {
    ...DEFAULT_COMPANY_PROFILE,
    ...(profile || {}),
  };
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
    throw new Error(
      responseBody?.detail || responseBody?.message || fallbackMessage,
    );
  }

  return responseBody;
}

async function uploadProfileAsset(url, file, fallbackMessage) {
  return requestJson(
    url,
    {
      method: "POST",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
        "X-File-Name": file.name,
      },
      body: file,
    },
    fallbackMessage,
  );
}

export async function fetchCompanyProfiles() {
  return requestJson(
    COMPANY_PROFILES_API_BASE_URL,
    {
      cache: "no-store",
    },
    "Unable to load company appearance profiles.",
  );
}

export async function fetchActiveCompanyProfile() {
  return requestJson(
    `${COMPANY_PROFILES_API_BASE_URL}/active`,
    {
      cache: "no-store",
    },
    "Unable to load the active company profile.",
  );
}

export async function createCompanyProfile(payload) {
  return requestJson(
    COMPANY_PROFILES_API_BASE_URL,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
    "Unable to create the company profile.",
  );
}

export async function updateCompanyProfile(profileId, payload) {
  return requestJson(
    `${COMPANY_PROFILES_API_BASE_URL}/${profileId}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
    "Unable to update the company profile.",
  );
}

export async function deleteCompanyProfile(profileId) {
  return requestJson(
    `${COMPANY_PROFILES_API_BASE_URL}/${profileId}`,
    {
      method: "DELETE",
    },
    "Unable to delete the company profile.",
  );
}

export async function activateCompanyProfile(profileId) {
  return requestJson(
    `${COMPANY_PROFILES_API_BASE_URL}/${profileId}/activate`,
    {
      method: "POST",
    },
    "Unable to activate the company profile.",
  );
}

export async function uploadCompanyProfileLogo(profileId, file) {
  return uploadProfileAsset(
    `${COMPANY_PROFILES_API_BASE_URL}/${profileId}/logo`,
    file,
    "Unable to upload the company logo.",
  );
}

export async function uploadCompanyProfileBackground(profileId, file) {
  return uploadProfileAsset(
    `${COMPANY_PROFILES_API_BASE_URL}/${profileId}/background`,
    file,
    "Unable to upload the background image.",
  );
}

export async function clearCompanyProfileAssets(profileId) {
  return requestJson(
    `${COMPANY_PROFILES_API_BASE_URL}/${profileId}/clear-assets`,
    {
      method: "POST",
    },
    "Unable to clear the company profile assets.",
  );
}
