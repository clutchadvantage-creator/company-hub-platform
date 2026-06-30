import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { CompanyProfileContext } from "./companyProfileStore";
import {
  activateCompanyProfile as activateCompanyProfileRequest,
  DEFAULT_COMPANY_PROFILE,
  fetchActiveCompanyProfile,
  normalizeCompanyProfile,
} from "../services/companyProfilesApi";

function buildTheme(profile) {
  const currentProfile = normalizeCompanyProfile(profile);

  return {
    currentProfile,
    companyName: currentProfile.companyName,
    appName: currentProfile.appName,
    primaryColor: currentProfile.primaryColor,
    secondaryColor: currentProfile.secondaryColor,
    accentColor: currentProfile.accentColor,
    warningColor: currentProfile.warningColor,
    backgroundColor: currentProfile.backgroundColor,
    panelColor: currentProfile.panelColor,
    textColor: currentProfile.textColor,
    sparkPrimaryColor: currentProfile.sparkPrimaryColor,
    sparkSecondaryColor: currentProfile.sparkSecondaryColor,
    sparkTertiaryColor: currentProfile.sparkTertiaryColor,
    backgroundOverlayStartColor: currentProfile.backgroundOverlayStartColor,
    backgroundOverlayEndColor: currentProfile.backgroundOverlayEndColor,
    logoUrl: currentProfile.logoUrl || "",
    backgroundImageUrl: currentProfile.backgroundImageUrl || "",
  };
}

function applyThemeVariables(theme) {
  const root = document.documentElement;

  root.style.setProperty("--company-primary-color", theme.primaryColor);
  root.style.setProperty("--company-secondary-color", theme.secondaryColor);
  root.style.setProperty("--company-accent-color", theme.accentColor);
  root.style.setProperty("--company-warning-color", theme.warningColor);
  root.style.setProperty("--company-background-color", theme.backgroundColor);
  root.style.setProperty("--company-panel-color", theme.panelColor);
  root.style.setProperty("--company-text-color", theme.textColor);
  root.style.setProperty(
    "--company-spark-primary-color",
    theme.sparkPrimaryColor,
  );
  root.style.setProperty(
    "--company-spark-secondary-color",
    theme.sparkSecondaryColor,
  );
  root.style.setProperty(
    "--company-spark-tertiary-color",
    theme.sparkTertiaryColor,
  );
  root.style.setProperty(
    "--company-overlay-start-color",
    theme.backgroundOverlayStartColor,
  );
  root.style.setProperty(
    "--company-overlay-end-color",
    theme.backgroundOverlayEndColor,
  );
}

export function CompanyProfileProvider({ children }) {
  const [currentProfile, setCurrentProfile] = useState(DEFAULT_COMPANY_PROFILE);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);

  const refreshProfile = useCallback(async () => {
    setIsLoadingProfile(true);

    try {
      const response = await fetchActiveCompanyProfile();
      setCurrentProfile(
        normalizeCompanyProfile(response?.profile || DEFAULT_COMPANY_PROFILE),
      );
    } catch {
      setCurrentProfile(DEFAULT_COMPANY_PROFILE);
    } finally {
      setIsLoadingProfile(false);
    }
  }, []);

  const activateProfile = useCallback(async (profileId) => {
    const response = await activateCompanyProfileRequest(profileId);
    const nextProfile = normalizeCompanyProfile(
      response?.profile || DEFAULT_COMPANY_PROFILE,
    );
    setCurrentProfile(nextProfile);
    return response;
  }, []);

  useEffect(() => {
    let isActive = true;

    async function loadInitialProfile() {
      try {
        const response = await fetchActiveCompanyProfile();

        if (!isActive) {
          return;
        }

        setCurrentProfile(
          normalizeCompanyProfile(response?.profile || DEFAULT_COMPANY_PROFILE),
        );
      } catch {
        if (isActive) {
          setCurrentProfile(DEFAULT_COMPANY_PROFILE);
        }
      } finally {
        if (isActive) {
          setIsLoadingProfile(false);
        }
      }
    }

    loadInitialProfile();

    return () => {
      isActive = false;
    };
  }, []);

  const theme = useMemo(() => buildTheme(currentProfile), [currentProfile]);

  useEffect(() => {
    applyThemeVariables(theme);
  }, [theme]);

  const contextValue = useMemo(
    () => ({
      currentProfile: theme.currentProfile,
      theme,
      isLoadingProfile,
      refreshProfile,
      activateProfile,
    }),
    [activateProfile, isLoadingProfile, refreshProfile, theme],
  );

  return (
    <CompanyProfileContext.Provider value={contextValue}>
      {children}
    </CompanyProfileContext.Provider>
  );
}
