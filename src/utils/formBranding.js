import { DEFAULT_COMPANY_PROFILE, normalizeCompanyProfile } from "../services/companyProfilesApi";

export function buildFormBranding(profile) {
  const currentProfile = normalizeCompanyProfile(profile || DEFAULT_COMPANY_PROFILE);

  return {
    companyName: currentProfile.companyName,
    hubName: currentProfile.appName,
    letterheadTitle: `${currentProfile.companyName} ${currentProfile.appName}`.trim(),
    letterheadSubtitle:
      "Digital company forms, documents, and internal workflow records.",
    logoUrl: currentProfile.logoUrl || "",
  };
}
