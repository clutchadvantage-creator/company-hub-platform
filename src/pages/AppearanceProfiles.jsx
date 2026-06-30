import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import SectionTitle from "../components/SectionTitle";
import { useCompanyProfile } from "../hooks/useCompanyProfile";
import {
  clearCompanyProfileAssets,
  createCompanyProfile,
  DEFAULT_COMPANY_PROFILE,
  deleteCompanyProfile,
  fetchCompanyProfiles,
  normalizeCompanyProfile,
  updateCompanyProfile,
  uploadCompanyProfileBackground,
  uploadCompanyProfileLogo,
} from "../services/companyProfilesApi";
import { buildOverlayGradient } from "../utils/companyTheme";

const DEFAULT_PAGE_COPY = {
  eyebrow: "Appearance Profiles",
  title: "Save and switch company branding any time",
  description:
    "Create reusable company profiles with different names, colors, logos, and background images without forcing a setup wizard on startup.",
  backTo: "/admin",
  backLabel: "Back To Admin",
  newProfileLabel: "New Profile",
  refreshProfilesLabel: "Refresh Profiles",
};

const PANEL_COLOR_FALLBACK = {
  hexColor: "#0f0f0f",
  alpha: 0.96,
};

const DEFAULT_PROFILE_ID = DEFAULT_COMPANY_PROFILE.id;

const COLOR_FIELD_CONFIG = [
  {
    name: "primaryColor",
    label: "Primary Color",
    fallbackColor: DEFAULT_COMPANY_PROFILE.primaryColor,
  },
  {
    name: "secondaryColor",
    label: "Secondary Color",
    fallbackColor: DEFAULT_COMPANY_PROFILE.secondaryColor,
  },
  {
    name: "accentColor",
    label: "Accent Color",
    fallbackColor: DEFAULT_COMPANY_PROFILE.accentColor,
  },
  {
    name: "warningColor",
    label: "Warning Color",
    fallbackColor: DEFAULT_COMPANY_PROFILE.warningColor,
  },
  {
    name: "backgroundColor",
    label: "Background Color",
    fallbackColor: DEFAULT_COMPANY_PROFILE.backgroundColor,
  },
  {
    name: "textColor",
    label: "Text Color",
    fallbackColor: DEFAULT_COMPANY_PROFILE.textColor,
  },
];

const OVERLAY_COLOR_FIELD_CONFIG = [
  {
    name: "backgroundOverlayStartColor",
    label: "Overlay Start Color",
    fallbackColor: DEFAULT_COMPANY_PROFILE.backgroundOverlayStartColor,
  },
  {
    name: "backgroundOverlayEndColor",
    label: "Overlay End Color",
    fallbackColor: DEFAULT_COMPANY_PROFILE.backgroundOverlayEndColor,
  },
];

const SPARK_COLOR_FIELD_CONFIG = [
  {
    name: "sparkPrimaryColor",
    label: "Spark Primary Color",
    fallbackColor: DEFAULT_COMPANY_PROFILE.sparkPrimaryColor,
  },
  {
    name: "sparkSecondaryColor",
    label: "Spark Secondary Color",
    fallbackColor: DEFAULT_COMPANY_PROFILE.sparkSecondaryColor,
  },
  {
    name: "sparkTertiaryColor",
    label: "Spark Tertiary Color",
    fallbackColor: DEFAULT_COMPANY_PROFILE.sparkTertiaryColor,
  },
];

const HEX_COLOR_PATTERN = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGB_COLOR_PATTERN =
  /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+))?\s*\)$/i;

function clampNumber(value, minValue, maxValue) {
  return Math.min(Math.max(value, minValue), maxValue);
}

function expandHexColor(value) {
  if (!HEX_COLOR_PATTERN.test(value)) {
    return "";
  }

  if (value.length === 7) {
    return value.toLowerCase();
  }

  const [, shortHex = ""] = value.match(/^#([0-9a-f]{3})$/i) || [];

  return `#${shortHex
    .split("")
    .map((character) => `${character}${character}`)
    .join("")}`.toLowerCase();
}

function componentToHex(value) {
  return Math.round(clampNumber(Number(value) || 0, 0, 255))
    .toString(16)
    .padStart(2, "0");
}

function rgbToHex(redValue, greenValue, blueValue) {
  return `#${componentToHex(redValue)}${componentToHex(greenValue)}${componentToHex(blueValue)}`;
}

function hexToRgb(hexColor) {
  const normalizedHex = expandHexColor(hexColor);

  if (!normalizedHex) {
    return { red: 15, green: 15, blue: 15 };
  }

  return {
    red: Number.parseInt(normalizedHex.slice(1, 3), 16),
    green: Number.parseInt(normalizedHex.slice(3, 5), 16),
    blue: Number.parseInt(normalizedHex.slice(5, 7), 16),
  };
}

function normalizeHexColor(colorValue, fallbackColor = "#000000") {
  const trimmedValue = String(colorValue || "").trim();
  const expandedHex = expandHexColor(trimmedValue);

  if (expandedHex) {
    return expandedHex;
  }

  const rgbMatch = trimmedValue.match(RGB_COLOR_PATTERN);

  if (rgbMatch) {
    return rgbToHex(rgbMatch[1], rgbMatch[2], rgbMatch[3]);
  }

  const fallbackHex = expandHexColor(String(fallbackColor || "").trim());
  return fallbackHex || "#000000";
}

function parsePanelColorValue(panelColor) {
  const trimmedValue = String(panelColor || "").trim();
  const rgbMatch = trimmedValue.match(RGB_COLOR_PATTERN);

  if (rgbMatch) {
    return {
      hexColor: rgbToHex(rgbMatch[1], rgbMatch[2], rgbMatch[3]),
      alpha: clampNumber(Number(rgbMatch[4] ?? 1), 0, 1),
    };
  }

  const normalizedHex = expandHexColor(trimmedValue);

  if (normalizedHex) {
    return {
      hexColor: normalizedHex,
      alpha: 1,
    };
  }

  return PANEL_COLOR_FALLBACK;
}

function buildPanelColorValue(hexColor, alphaValue) {
  const { red, green, blue } = hexToRgb(hexColor);
  return `rgba(${red}, ${green}, ${blue}, ${clampNumber(alphaValue, 0, 1).toFixed(2)})`;
}

function createProfileDraft(sourceProfile = DEFAULT_COMPANY_PROFILE) {
  const normalizedProfile = normalizeCompanyProfile(sourceProfile);

  return {
    profileName: normalizedProfile.profileName,
    companyName: normalizedProfile.companyName,
    appName: normalizedProfile.appName,
    logoPath: normalizedProfile.logoPath || "",
    logoUrl: normalizedProfile.logoUrl || "",
    backgroundImagePath: normalizedProfile.backgroundImagePath || "",
    backgroundImageUrl: normalizedProfile.backgroundImageUrl || "",
    primaryColor: normalizedProfile.primaryColor,
    secondaryColor: normalizedProfile.secondaryColor,
    accentColor: normalizedProfile.accentColor,
    warningColor: normalizedProfile.warningColor,
    backgroundColor: normalizedProfile.backgroundColor,
    panelColor: normalizedProfile.panelColor,
    textColor: normalizedProfile.textColor,
    sparkPrimaryColor: normalizedProfile.sparkPrimaryColor,
    sparkSecondaryColor: normalizedProfile.sparkSecondaryColor,
    sparkTertiaryColor: normalizedProfile.sparkTertiaryColor,
    backgroundOverlayStartColor: normalizedProfile.backgroundOverlayStartColor,
    backgroundOverlayEndColor: normalizedProfile.backgroundOverlayEndColor,
  };
}

export default function AppearanceProfiles({
  eyebrow = DEFAULT_PAGE_COPY.eyebrow,
  title = DEFAULT_PAGE_COPY.title,
  description = DEFAULT_PAGE_COPY.description,
  backTo = DEFAULT_PAGE_COPY.backTo,
  backLabel = DEFAULT_PAGE_COPY.backLabel,
  newProfileLabel = DEFAULT_PAGE_COPY.newProfileLabel,
  refreshProfilesLabel = DEFAULT_PAGE_COPY.refreshProfilesLabel,
} = {}) {
  const {
    currentProfile,
    activateProfile,
    refreshProfile,
  } = useCompanyProfile();
  const [profiles, setProfiles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [editingProfileId, setEditingProfileId] = useState("");
  const [draft, setDraft] = useState(createProfileDraft());
  const [feedback, setFeedback] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [uploadingAssetKey, setUploadingAssetKey] = useState("");
  const isEditingDefaultProfile = editingProfileId === DEFAULT_PROFILE_ID;
  const hasDraftAssets = Boolean(
    draft.logoPath ||
      draft.logoUrl ||
      draft.backgroundImagePath ||
      draft.backgroundImageUrl,
  );

  const loadProfiles = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await fetchCompanyProfiles();
      setProfiles(Array.isArray(response?.items) ? response.items : []);
    } catch (error) {
      setErrorMessage(
        error.message || "Unable to load company appearance profiles.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isActive = true;

    async function loadInitialProfiles() {
      try {
        const response = await fetchCompanyProfiles();

        if (!isActive) {
          return;
        }

        setProfiles(Array.isArray(response?.items) ? response.items : []);
        setErrorMessage("");
      } catch (error) {
        if (isActive) {
          setErrorMessage(
            error.message || "Unable to load company appearance profiles.",
          );
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    loadInitialProfiles();

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (!feedback) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setFeedback(null);
    }, 4500);

    return () => window.clearTimeout(timeoutId);
  }, [feedback]);

  function handleEditProfile(profile) {
    if (profile.id === DEFAULT_PROFILE_ID) {
      setErrorMessage(
        "The default company profile is locked. Create a new profile if you want to customize branding.",
      );
      setFeedback(null);
      return;
    }

    setEditingProfileId(profile.id || "");
    setDraft(createProfileDraft(profile));
    setFeedback(null);
    setErrorMessage("");
  }

  function handleCreateNew() {
    setEditingProfileId("");
    setDraft(createProfileDraft(DEFAULT_COMPANY_PROFILE));
    setFeedback(null);
    setErrorMessage("");
  }

  function updateDraft(fieldName, value) {
    setDraft((currentDraft) => ({
      ...currentDraft,
      [fieldName]: value,
    }));
  }

  function upsertSavedProfile(savedProfile) {
    setProfiles((currentProfiles) => {
      const nextProfiles = currentProfiles.some(
        (profile) => profile.id === savedProfile.id,
      )
        ? currentProfiles.map((profile) =>
            profile.id === savedProfile.id ? savedProfile : profile,
          )
        : [...currentProfiles, savedProfile];

      return nextProfiles;
    });
  }

  async function saveDraftProfile() {
    const payload = {
      profileName: draft.profileName,
      companyName: draft.companyName,
      appName: draft.appName,
      primaryColor: draft.primaryColor,
      secondaryColor: draft.secondaryColor,
      accentColor: draft.accentColor,
      warningColor: draft.warningColor,
      backgroundColor: draft.backgroundColor,
      panelColor: draft.panelColor,
      textColor: draft.textColor,
      sparkPrimaryColor: draft.sparkPrimaryColor,
      sparkSecondaryColor: draft.sparkSecondaryColor,
      sparkTertiaryColor: draft.sparkTertiaryColor,
      backgroundOverlayStartColor: draft.backgroundOverlayStartColor,
      backgroundOverlayEndColor: draft.backgroundOverlayEndColor,
      logoPath: draft.logoPath,
      backgroundImagePath: draft.backgroundImagePath,
    };

    const response = editingProfileId
      ? await updateCompanyProfile(editingProfileId, payload)
      : await createCompanyProfile(payload);

    const savedProfile = normalizeCompanyProfile(response?.profile || payload);
    const returnedProfileId = String(response?.profile?.id || "").trim();

    if (!editingProfileId && !returnedProfileId) {
      throw new Error(
        "The profile was not saved correctly. Please try saving it again before uploading files.",
      );
    }

    upsertSavedProfile(savedProfile);
    setEditingProfileId(returnedProfileId || savedProfile.id || editingProfileId);
    setDraft(createProfileDraft(savedProfile));

    if (savedProfile.id === currentProfile.id) {
      await refreshProfile();
    }

    return {
      response,
      savedProfile,
    };
  }

  async function handleSaveProfile(event) {
    event.preventDefault();

    if (isEditingDefaultProfile) {
      setErrorMessage(
        "The default company profile is locked and cannot be edited.",
      );
      setFeedback(null);
      return;
    }

    setIsSaving(true);
    setErrorMessage("");
    setFeedback(null);

    try {
      const wasCreatingNewProfile = !editingProfileId;
      const { response } = await saveDraftProfile();
      setFeedback({
        type: "success",
        text:
          response?.message ||
          (wasCreatingNewProfile
            ? "Appearance profile created successfully."
            : "Appearance profile updated successfully."),
      });
    } catch (error) {
      setErrorMessage(error.message || "Unable to save the appearance profile.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteProfile(profile) {
    if (profile.id === DEFAULT_PROFILE_ID) {
      setErrorMessage(
        "The default company profile is locked and cannot be deleted.",
      );
      setFeedback(null);
      return;
    }

    if (
      !window.confirm(
        `Delete the "${profile.profileName || "profile"}" appearance profile?`,
      )
    ) {
      return;
    }

    setIsSaving(true);
    setErrorMessage("");
    setFeedback(null);

    try {
      const response = await deleteCompanyProfile(profile.id);
      setProfiles((currentProfiles) =>
        currentProfiles.filter((currentProfileItem) => currentProfileItem.id !== profile.id),
      );

      if (editingProfileId === profile.id) {
        setEditingProfileId("");
        setDraft(createProfileDraft(DEFAULT_COMPANY_PROFILE));
      }

      await refreshProfile();
      setFeedback({
        type: "success",
        text: response.message || "Appearance profile deleted successfully.",
      });
    } catch (error) {
      setErrorMessage(
        error.message || "Unable to delete the appearance profile.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleActivateProfile(profile) {
    setIsSaving(true);
    setErrorMessage("");
    setFeedback(null);

    try {
      const response = await activateProfile(profile.id);
      setFeedback({
        type: "success",
        text: response.message || "Appearance profile activated successfully.",
      });
    } catch (error) {
      setErrorMessage(
        error.message || "Unable to activate the appearance profile.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUploadAsset(assetType, file) {
    if (!file || !editingProfileId) {
      return;
    }

    if (isEditingDefaultProfile) {
      setErrorMessage(
        "The default company profile is locked and cannot receive uploaded assets.",
      );
      setFeedback(null);
      return;
    }

    setUploadingAssetKey(assetType);
    setErrorMessage("");
    setFeedback(null);

    try {
      const response =
        assetType === "logo"
          ? await uploadCompanyProfileLogo(editingProfileId, file)
          : await uploadCompanyProfileBackground(editingProfileId, file);
      const updatedProfile = normalizeCompanyProfile(response?.profile);

      upsertSavedProfile(updatedProfile);
      setDraft(createProfileDraft(updatedProfile));

      if (updatedProfile.id === currentProfile.id) {
        await refreshProfile();
      }

      setFeedback({
        type: "success",
        text: response.message || "Profile asset uploaded successfully.",
      });
    } catch (error) {
      setErrorMessage(error.message || "Unable to upload the profile asset.");
    } finally {
      setUploadingAssetKey("");
    }
  }

  async function handleClearAssets() {
    if (!editingProfileId || isEditingDefaultProfile) {
      setErrorMessage(
        "The default company profile stays asset-free and cannot be edited.",
      );
      setFeedback(null);
      return;
    }

    if (!hasDraftAssets) {
      setErrorMessage("There is no uploaded logo or background to clear.");
      setFeedback(null);
      return;
    }

    if (
      !window.confirm(
        "Clear the uploaded logo and background image from this company profile?",
      )
    ) {
      return;
    }

    setIsSaving(true);
    setErrorMessage("");
    setFeedback(null);

    try {
      const response = await clearCompanyProfileAssets(editingProfileId);
      const updatedProfile = normalizeCompanyProfile(response?.profile);

      upsertSavedProfile(updatedProfile);
      setDraft(createProfileDraft(updatedProfile));

      if (updatedProfile.id === currentProfile.id) {
        await refreshProfile();
      }

      setFeedback({
        type: "success",
        text:
          response?.message ||
          "Profile logo and background image were cleared successfully.",
      });
    } catch (error) {
      setErrorMessage(
        error.message || "Unable to clear the profile logo and background.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  const sortedProfiles = useMemo(() => {
    return [...profiles].sort((leftProfile, rightProfile) => {
      if (leftProfile.id === currentProfile.id) {
        return -1;
      }

      if (rightProfile.id === currentProfile.id) {
        return 1;
      }

      return String(leftProfile.profileName || "").localeCompare(
        String(rightProfile.profileName || ""),
      );
    });
  }, [profiles, currentProfile.id]);

  const panelColorSettings = useMemo(
    () => parsePanelColorValue(draft.panelColor),
    [draft.panelColor],
  );
  const isDraftSaved = Boolean(editingProfileId);

  function handleColorFieldChange(fieldName, value, fallbackColor) {
    updateDraft(fieldName, normalizeHexColor(value, fallbackColor));
  }

  function handlePanelColorHexChange(value) {
    updateDraft(
      "panelColor",
      buildPanelColorValue(value, panelColorSettings.alpha),
    );
  }

  function handlePanelOpacityChange(value) {
    updateDraft(
      "panelColor",
      buildPanelColorValue(panelColorSettings.hexColor, Number(value)),
    );
  }

  return (
    <>
      <section style={heroStyle}>
        <div>
          <p style={eyebrowStyle}>{eyebrow}</p>
          <h2 style={heroTitleStyle}>{title}</h2>
          <p style={heroCopyStyle}>{description}</p>
        </div>

        <div style={heroActionsStyle}>
          <button type="button" style={primaryButtonStyle} onClick={handleCreateNew}>
            {newProfileLabel}
          </button>

          <button type="button" style={secondaryButtonStyle} onClick={loadProfiles}>
            {refreshProfilesLabel}
          </button>

          <Link to={backTo} data-ui-button="true" style={secondaryButtonStyle}>
            {backLabel}
          </Link>
        </div>
      </section>

      <section style={activeSettingsPanelStyle}>
        <SectionTitle
          eyebrow="Current Live Settings"
          title="-Current Applied Branding-"
          description="The company name, colors, logo, and background below are the settings the whole hub is currently using. Select a saved profile and click Apply Settings to switch the live company branding."
          as="h3"
          titleStyle={sectionTitleStyle}
        />

        <div style={activeSettingsGridStyle}>
          <article style={activeSettingsCardStyle}>
            <span style={activeSettingsLabelStyle}>Company Name</span>
            <strong style={activeSettingsValueStyle}>
              {currentProfile.companyName || "Company Hub"}
            </strong>
          </article>

          <article style={activeSettingsCardStyle}>
            <span style={activeSettingsLabelStyle}>App Name</span>
            <strong style={activeSettingsValueStyle}>
              {currentProfile.appName || "Internal Hub"}
            </strong>
          </article>

          <article style={activeSettingsCardStyle}>
            <span style={activeSettingsLabelStyle}>Active Profile</span>
            <strong style={activeSettingsValueStyle}>
              {sortedProfiles.find((profile) => profile.id === currentProfile.id)
                ?.profileName || currentProfile.profileName || "Default"}
            </strong>
          </article>
        </div>
      </section>

      {feedback ? (
        <section
          style={{
            ...bannerStyle,
            ...(feedback.type === "error" ? errorBannerStyle : successBannerStyle),
          }}
        >
          {feedback.text}
        </section>
      ) : null}

      {errorMessage ? (
        <section style={{ ...bannerStyle, ...errorBannerStyle }}>
          {errorMessage}
        </section>
      ) : null}

      <section style={pageGridStyle}>
        <div style={panelStyle}>
          <SectionTitle
            eyebrow="Saved Profiles"
            title="-Saved Company Settings-"
            description="Load a saved profile into the editor to change it, or click Apply Settings to make that company profile live across the whole hub."
            as="h3"
            titleStyle={sectionTitleStyle}
          />

          {isLoading ? (
            <div style={emptyStateStyle}>Loading saved appearance profiles...</div>
          ) : sortedProfiles.length ? (
            <div style={profileListStyle}>
              {sortedProfiles.map((profile) => {
                const isActive = profile.id === currentProfile.id;
                const isDefaultProfile = profile.id === DEFAULT_PROFILE_ID;

                return (
                  <article
                    key={profile.id}
                    style={{
                      ...profileCardStyle,
                      ...(isActive ? activeProfileCardStyle : null),
                    }}
                  >
                    <div style={profileCardHeaderStyle}>
                      <div>
                        <div style={profileNameStyle}>
                          {profile.profileName || "Unnamed Profile"}
                        </div>
                        <div style={profileMetaStyle}>
                          {profile.companyName || "Company Hub"} /{" "}
                          {profile.appName || "Internal Hub"}
                        </div>
                        {isDefaultProfile ? (
                          <div style={lockedProfileNoteStyle}>
                            Locked neutral fallback profile with no logo or
                            background image.
                          </div>
                        ) : null}
                      </div>

                      <span
                        style={{
                          ...statusPillStyle,
                          ...(isActive ? statusPillActiveStyle : statusPillQuietStyle),
                        }}
                      >
                        {isActive ? "Active" : "Saved"}
                      </span>
                    </div>

                    <div style={swatchRowStyle}>
                      {[
                        profile.primaryColor,
                        profile.accentColor,
                        profile.warningColor,
                        profile.backgroundColor,
                        profile.textColor,
                      ].map((colorValue, index) => (
                        <span
                          key={`${profile.id}-swatch-${index}`}
                          style={{
                            ...swatchStyle,
                            background: colorValue || "#111111",
                          }}
                        />
                      ))}
                    </div>

                    <div style={profileActionsStyle}>
                      {isDefaultProfile ? (
                        <span style={lockedProfilePillStyle}>Default Locked</span>
                      ) : (
                        <button
                          type="button"
                          style={secondaryButtonStyle}
                          onClick={() => handleEditProfile(profile)}
                        >
                          Edit
                        </button>
                      )}

                      <button
                        type="button"
                        style={primaryButtonStyle}
                        onClick={() => handleActivateProfile(profile)}
                        disabled={isSaving || isActive}
                      >
                        {isActive ? "Currently Applied" : "Apply Settings"}
                      </button>

                      {profile.id !== DEFAULT_COMPANY_PROFILE.id ? (
                        <button
                          type="button"
                          style={dangerButtonStyle}
                          onClick={() => handleDeleteProfile(profile)}
                          disabled={isSaving}
                        >
                          Delete
                        </button>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div style={emptyStateStyle}>
              No saved company profiles exist yet.
            </div>
          )}
        </div>

        <div style={panelStyle}>
          <SectionTitle
            eyebrow={editingProfileId ? "Edit Profile" : "Create Profile"}
            title={
              isEditingDefaultProfile
                ? "Default company profile is locked"
                : editingProfileId
                ? "Adjust the selected company appearance"
                : "-Build Your Appearance Profile-"
            }
            description={
              isEditingDefaultProfile
                ? "The default company profile is always the neutral black, white, and gray fallback with no logo or background image. Create a new profile to customize branding."
                : "Set brand text, choose colors, upload a logo or background image, and save the profile for later use."
            }
            as="h3"
            titleStyle={sectionTitleStyle}
          />

          <form onSubmit={handleSaveProfile} style={editorFormStyle}>
            <div style={editorGridStyle}>
              <label style={fieldStyle}>
                <span style={fieldLabelStyle}>Profile Name</span>
                <input
                  type="text"
                  value={draft.profileName}
                  onChange={(event) => updateDraft("profileName", event.target.value)}
                  style={inputStyle}
                  disabled={isEditingDefaultProfile}
                />
              </label>

              <label style={fieldStyle}>
                <span style={fieldLabelStyle}>Company Name</span>
                <input
                  type="text"
                  value={draft.companyName}
                  onChange={(event) => updateDraft("companyName", event.target.value)}
                  style={inputStyle}
                  disabled={isEditingDefaultProfile}
                />
              </label>

              <label style={fieldStyle}>
                <span style={fieldLabelStyle}>App Name</span>
                <input
                  type="text"
                  value={draft.appName}
                  onChange={(event) => updateDraft("appName", event.target.value)}
                  style={inputStyle}
                  disabled={isEditingDefaultProfile}
                />
              </label>

              {COLOR_FIELD_CONFIG.map((field) => {
                const currentColor = normalizeHexColor(
                  draft[field.name],
                  field.fallbackColor,
                );

                return (
                  <label key={field.name} style={fieldStyle}>
                    <span style={fieldLabelStyle}>{field.label}</span>

                    <div style={colorPickerRowStyle}>
                      <input
                        type="color"
                        value={currentColor}
                        disabled={isEditingDefaultProfile}
                        onChange={(event) =>
                          handleColorFieldChange(
                            field.name,
                            event.target.value,
                            field.fallbackColor,
                          )
                        }
                        style={colorPickerInputStyle}
                      />

                      <div style={colorValuePillStyle}>
                        {currentColor.toUpperCase()}
                      </div>
                    </div>
                  </label>
                );
              })}

              <div style={{ ...settingsSectionStyle, gridColumn: "1 / -1" }}>
                <div style={settingsSectionHeaderStyle}>
                  <span style={settingsSectionTitleStyle}>Background Overlay</span>
                  <span style={settingsSectionCopyStyle}>
                    These colors drive the gradient overlay shown over company
                    background images throughout the hub.
                  </span>
                </div>

                <div style={settingsSectionGridStyle}>
                  {OVERLAY_COLOR_FIELD_CONFIG.map((field) => {
                    const currentColor = normalizeHexColor(
                      draft[field.name],
                      field.fallbackColor,
                    );

                    return (
                      <label key={field.name} style={fieldStyle}>
                        <span style={fieldLabelStyle}>{field.label}</span>

                        <div style={colorPickerRowStyle}>
                          <input
                            type="color"
                            value={currentColor}
                            disabled={isEditingDefaultProfile}
                            onChange={(event) =>
                              handleColorFieldChange(
                                field.name,
                                event.target.value,
                                field.fallbackColor,
                              )
                            }
                            style={colorPickerInputStyle}
                          />

                          <div style={colorValuePillStyle}>
                            {currentColor.toUpperCase()}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div style={{ ...settingsSectionStyle, gridColumn: "1 / -1" }}>
                <div style={settingsSectionHeaderStyle}>
                  <span style={settingsSectionTitleStyle}>Spark Effects</span>
                  <span style={settingsSectionCopyStyle}>
                    These colors control the click and interaction sparks used
                    throughout the app.
                  </span>
                </div>

                <div style={settingsSectionGridStyle}>
                  {SPARK_COLOR_FIELD_CONFIG.map((field) => {
                    const currentColor = normalizeHexColor(
                      draft[field.name],
                      field.fallbackColor,
                    );

                    return (
                      <label key={field.name} style={fieldStyle}>
                        <span style={fieldLabelStyle}>{field.label}</span>

                        <div style={colorPickerRowStyle}>
                          <input
                            type="color"
                            value={currentColor}
                            disabled={isEditingDefaultProfile}
                            onChange={(event) =>
                              handleColorFieldChange(
                                field.name,
                                event.target.value,
                                field.fallbackColor,
                              )
                            }
                            style={colorPickerInputStyle}
                          />

                          <div style={colorValuePillStyle}>
                            {currentColor.toUpperCase()}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div style={{ ...fieldStyle, gridColumn: "1 / -1" }}>
                <span style={fieldLabelStyle}>Panel Color</span>

                <div style={panelColorEditorStyle}>
                  <div style={fieldStyle}>
                    <span style={fieldSubLabelStyle}>Panel Base Color</span>

                    <div style={colorPickerRowStyle}>
                      <input
                        type="color"
                        value={panelColorSettings.hexColor}
                        disabled={isEditingDefaultProfile}
                        onChange={(event) =>
                          handlePanelColorHexChange(event.target.value)
                        }
                        style={colorPickerInputStyle}
                      />

                      <div style={colorValuePillStyle}>
                        {panelColorSettings.hexColor.toUpperCase()}
                      </div>
                    </div>
                  </div>

                  <label style={fieldStyle}>
                    <span style={fieldSubLabelStyle}>Panel Opacity</span>

                    <div style={opacityControlRowStyle}>
                      <input
                        type="range"
                        min="0.1"
                        max="1"
                        step="0.01"
                        value={panelColorSettings.alpha}
                        disabled={isEditingDefaultProfile}
                        onChange={(event) =>
                          handlePanelOpacityChange(event.target.value)
                        }
                        style={opacitySliderStyle}
                      />

                      <div style={colorValuePillStyle}>
                        {Math.round(panelColorSettings.alpha * 100)}%
                      </div>
                    </div>
                  </label>
                </div>

                <span style={fieldHintStyle}>
                  The panel color keeps a separate opacity control so your cards
                  can stay translucent while you still click to choose the base color.
                </span>
              </div>
            </div>

            <div style={assetPanelStyle}>
              <div style={assetCopyStyle}>
                {isEditingDefaultProfile
                  ? "The default company profile is locked. It always uses the neutral fallback colors with no logo or background image."
                  : isDraftSaved
                  ? "This settings profile is saved. You can upload a logo and background image now."
                  : "Save this settings profile first. Once it is saved, the logo and background upload buttons will unlock."}
              </div>

              <div
                style={{
                  ...assetStatusPillStyle,
                  ...(isDraftSaved && !isEditingDefaultProfile
                    ? assetStatusPillReadyStyle
                    : assetStatusPillLockedStyle),
                }}
              >
                {isDraftSaved
                  ? isEditingDefaultProfile
                    ? "Default Profile Locked"
                    : `Saved Profile Ready: ${draft.profileName || "Unnamed Profile"}`
                  : "Uploads Locked Until Profile Is Saved"}
              </div>

              <div style={assetControlsStyle}>
                <label
                  style={{
                    ...uploadButtonStyle,
                    ...(isDraftSaved && !isEditingDefaultProfile
                      ? null
                      : disabledUploadButtonStyle),
                  }}
                  onClick={() => {
                    if (isEditingDefaultProfile) {
                      setErrorMessage(
                        "The default company profile is locked and cannot receive uploaded assets.",
                      );
                    } else if (!isDraftSaved) {
                      setErrorMessage(
                        "Save the company settings profile first, then upload a logo.",
                      );
                    }
                  }}
                >
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.svg"
                    style={hiddenInputStyle}
                    disabled={
                      !isDraftSaved ||
                      isEditingDefaultProfile ||
                      Boolean(uploadingAssetKey)
                    }
                    onChange={(event) => {
                      handleUploadAsset("logo", event.target.files?.[0] || null);
                      event.target.value = "";
                    }}
                  />
                  {uploadingAssetKey === "logo" ? "Uploading Logo..." : "Upload Logo"}
                </label>

                <label
                  style={{
                    ...uploadButtonStyle,
                    ...(isDraftSaved && !isEditingDefaultProfile
                      ? null
                      : disabledUploadButtonStyle),
                  }}
                  onClick={() => {
                    if (isEditingDefaultProfile) {
                      setErrorMessage(
                        "The default company profile is locked and cannot receive uploaded assets.",
                      );
                    } else if (!isDraftSaved) {
                      setErrorMessage(
                        "Save the company settings profile first, then upload a background image.",
                      );
                    }
                  }}
                >
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    style={hiddenInputStyle}
                    disabled={
                      !isDraftSaved ||
                      isEditingDefaultProfile ||
                      Boolean(uploadingAssetKey)
                    }
                    onChange={(event) => {
                      handleUploadAsset(
                        "background",
                        event.target.files?.[0] || null,
                      );
                      event.target.value = "";
                    }}
                  />
                  {uploadingAssetKey === "background"
                    ? "Uploading Background..."
                    : "Upload Background"}
                </label>

                <button
                  type="button"
                  style={dangerButtonStyle}
                  disabled={
                    !isDraftSaved ||
                    isEditingDefaultProfile ||
                    !hasDraftAssets ||
                    isSaving ||
                    Boolean(uploadingAssetKey)
                  }
                  onClick={handleClearAssets}
                >
                  Clear
                </button>
              </div>
            </div>

            <div style={previewCardStyle}>
              <div style={previewHeaderStyle}>
                <div>
                  <div style={previewTitleStyle}>Live Preview</div>
                  <div style={previewCopyStyle}>
                    This preview helps you see the company profile before saving
                    and activating it.
                  </div>
                </div>

                <span style={previewPillStyle}>{draft.profileName || "Profile"}</span>
              </div>

              <div
                style={{
                  ...previewSurfaceStyle,
                  background: draft.backgroundImageUrl
                    ? `${buildOverlayGradient(
                        draft.backgroundOverlayStartColor,
                        draft.backgroundOverlayEndColor,
                      )}, url(${draft.backgroundImageUrl})`
                    : draft.backgroundColor,
                  color: draft.textColor,
                }}
              >
                <div
                  style={{
                    ...previewPanelStyle,
                    background: draft.panelColor,
                    color: draft.textColor,
                  }}
                >
                  <div style={previewBrandRowStyle}>
                    {draft.logoUrl ? (
                      <img
                        src={draft.logoUrl}
                        alt={`${draft.companyName || "Company"} logo`}
                        style={previewLogoStyle}
                      />
                    ) : (
                      <div
                        style={{
                          ...previewLogoPlaceholderStyle,
                          borderColor: draft.warningColor,
                          color: draft.warningColor,
                        }}
                      >
                        LOGO
                      </div>
                    )}

                    <div>
                      <div
                        style={{
                          ...previewEyebrowStyle,
                          color: draft.accentColor,
                        }}
                      >
                        {draft.companyName || "Company Hub"}
                      </div>
                      <div style={previewHeadingStyle}>
                        {draft.appName || "Internal Hub"}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      ...previewDividerStyle,
                      background: `linear-gradient(90deg, ${draft.accentColor}, ${draft.warningColor})`,
                    }}
                  />

                  <div style={previewButtonRowStyle}>
                    <span
                      style={{
                        ...previewButtonStyle,
                        background: draft.primaryColor,
                        color: draft.secondaryColor,
                        borderColor: draft.accentColor,
                      }}
                    >
                      Primary Action
                    </span>
                    <span
                      style={{
                        ...previewTagStyle,
                        background: draft.warningColor,
                        color: draft.primaryColor,
                      }}
                    >
                      Warning
                    </span>
                  </div>

                  <div style={previewSparkRowStyle}>
                    {[draft.sparkPrimaryColor, draft.sparkSecondaryColor, draft.sparkTertiaryColor].map(
                      (colorValue, index) => (
                        <span
                          key={`preview-spark-${index}`}
                          style={{
                            ...previewSparkStyle,
                            background: colorValue,
                            color: colorValue,
                          }}
                        />
                      ),
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div style={formActionsStyle}>
              <button type="button" style={secondaryButtonStyle} onClick={handleCreateNew}>
                Reset Editor
              </button>

              <button
                type="submit"
                style={primaryButtonStyle}
                disabled={isSaving || isEditingDefaultProfile}
              >
                {isSaving
                  ? "Saving..."
                  : editingProfileId
                    ? "Save Profile Changes"
                    : "Create Profile"}
              </button>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}

const heroStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: "20px",
  alignItems: "center",
  background:
    "linear-gradient(135deg, color-mix(in srgb, var(--company-accent-color) 22%, transparent), rgba(15,15,15,0.97) 58%, color-mix(in srgb, var(--company-warning-color) 12%, transparent))",
  border: "1px solid color-mix(in srgb, var(--company-warning-color) 18%, transparent)",
  borderRadius: "24px",
  padding: "28px",
  marginBottom: "24px",
};

const eyebrowStyle = {
  margin: 0,
  color: "var(--company-warning-color)",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
};

const heroTitleStyle = {
  margin: "12px 0 10px",
  color: "var(--company-text-color)",
  fontSize: "clamp(30px, 4vw, 42px)",
  lineHeight: 1.08,
};

const heroCopyStyle = {
  margin: 0,
  color: "#e5e7eb",
  lineHeight: 1.7,
  fontSize: "16px",
  maxWidth: "760px",
};

const heroActionsStyle = {
  display: "flex",
  gap: "12px",
  flexWrap: "wrap",
  justifySelf: "start",
};

const bannerStyle = {
  borderRadius: "18px",
  padding: "14px 16px",
  marginBottom: "24px",
  fontWeight: 700,
};

const activeSettingsPanelStyle = {
  background: "var(--company-panel-color)",
  border: "1px solid #2a2a2a",
  borderRadius: "22px",
  padding: "24px",
  marginBottom: "24px",
  boxShadow: "0 18px 38px rgba(0, 0, 0, 0.18)",
};

const activeSettingsGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "14px",
};

const activeSettingsCardStyle = {
  background: "rgba(16,16,16,0.96)",
  border: "1px solid #2a2a2a",
  borderRadius: "18px",
  padding: "18px",
  display: "grid",
  gap: "8px",
};

const activeSettingsLabelStyle = {
  color: "#d4d4d4",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const activeSettingsValueStyle = {
  color: "var(--company-text-color)",
  fontSize: "18px",
  lineHeight: 1.4,
};

const successBannerStyle = {
  background: "rgba(20,83,45,0.9)",
  border: "1px solid rgba(34,197,94,0.24)",
  color: "#ecfdf5",
};

const errorBannerStyle = {
  background: "rgba(127,29,29,0.9)",
  border: "1px solid rgba(239,68,68,0.24)",
  color: "#fee2e2",
};

const pageGridStyle = {
  display: "grid",
  gridTemplateColumns: "minmax(320px, 420px) minmax(0, 1fr)",
  gap: "24px",
  alignItems: "start",
};

const panelStyle = {
  background: "var(--company-panel-color)",
  border: "1px solid #2a2a2a",
  borderRadius: "22px",
  padding: "24px",
  boxShadow: "0 18px 38px rgba(0, 0, 0, 0.18)",
};

const sectionTitleStyle = {
  color: "var(--company-text-color)",
  fontSize: "28px",
};

const profileListStyle = {
  display: "grid",
  gap: "14px",
};

const profileCardStyle = {
  background: "rgba(16,16,16,0.96)",
  border: "1px solid #2a2a2a",
  borderRadius: "18px",
  padding: "18px",
  display: "grid",
  gap: "14px",
};

const activeProfileCardStyle = {
  borderColor: "color-mix(in srgb, var(--company-warning-color) 40%, transparent)",
  boxShadow: "0 0 0 1px color-mix(in srgb, var(--company-warning-color) 18%, transparent)",
};

const profileCardHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  alignItems: "start",
};

const profileNameStyle = {
  color: "var(--company-text-color)",
  fontSize: "18px",
  fontWeight: 800,
};

const profileMetaStyle = {
  color: "#d4d4d4",
  fontSize: "14px",
  lineHeight: 1.6,
  marginTop: "4px",
};

const lockedProfileNoteStyle = {
  color: "#d1d5db",
  fontSize: "12px",
  lineHeight: 1.6,
  marginTop: "8px",
  letterSpacing: "0.04em",
  textTransform: "uppercase",
};

const statusPillStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "999px",
  padding: "7px 12px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const statusPillActiveStyle = {
  background: "rgba(250,204,21,0.14)",
  border: "1px solid rgba(250,204,21,0.24)",
  color: "#fde68a",
};

const statusPillQuietStyle = {
  background: "rgba(220,38,38,0.12)",
  border: "1px solid rgba(220,38,38,0.22)",
  color: "#fca5a5",
};

const swatchRowStyle = {
  display: "flex",
  gap: "8px",
  flexWrap: "wrap",
};

const swatchStyle = {
  width: "28px",
  height: "28px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.12)",
};

const profileActionsStyle = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
};

const lockedProfilePillStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "rgba(156,163,175,0.14)",
  border: "1px solid rgba(209,213,219,0.24)",
  color: "#e5e7eb",
  borderRadius: "999px",
  padding: "10px 14px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const editorFormStyle = {
  display: "grid",
  gap: "20px",
};

const editorGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "16px",
};

const fieldStyle = {
  display: "grid",
  gap: "8px",
};

const fieldLabelStyle = {
  color: "var(--company-text-color)",
  fontWeight: 700,
  fontSize: "14px",
};

const fieldSubLabelStyle = {
  color: "#d4d4d4",
  fontWeight: 700,
  fontSize: "12px",
  letterSpacing: "0.06em",
  textTransform: "uppercase",
};

const fieldHintStyle = {
  color: "#bdbdbd",
  fontSize: "13px",
  lineHeight: 1.6,
};

const inputStyle = {
  width: "100%",
  background: "#121212",
  color: "var(--company-text-color)",
  border: "1px solid #2c2c2c",
  borderRadius: "14px",
  padding: "13px 14px",
  fontSize: "15px",
  outline: "none",
  minHeight: "50px",
};

const colorPickerRowStyle = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  minHeight: "50px",
};

const colorPickerInputStyle = {
  width: "64px",
  minWidth: "64px",
  height: "50px",
  padding: "4px",
  background: "#121212",
  border: "1px solid #2c2c2c",
  borderRadius: "14px",
  cursor: "pointer",
};

const colorValuePillStyle = {
  minHeight: "50px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#111111",
  color: "var(--company-text-color)",
  border: "1px solid #2c2c2c",
  borderRadius: "14px",
  padding: "0 14px",
  fontSize: "13px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const panelColorEditorStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
  gap: "16px",
  background: "#111111",
  border: "1px solid #262626",
  borderRadius: "18px",
  padding: "16px",
};

const settingsSectionStyle = {
  display: "grid",
  gap: "14px",
  background: "#111111",
  border: "1px solid #262626",
  borderRadius: "18px",
  padding: "16px",
};

const settingsSectionHeaderStyle = {
  display: "grid",
  gap: "6px",
};

const settingsSectionTitleStyle = {
  color: "var(--company-text-color)",
  fontSize: "15px",
  fontWeight: 800,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
};

const settingsSectionCopyStyle = {
  color: "#bdbdbd",
  fontSize: "13px",
  lineHeight: 1.6,
};

const settingsSectionGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "16px",
};

const opacityControlRowStyle = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  minHeight: "50px",
};

const opacitySliderStyle = {
  width: "100%",
  accentColor: "var(--company-accent-color)",
  cursor: "pointer",
};

const assetPanelStyle = {
  background: "#111111",
  border: "1px solid #262626",
  borderRadius: "18px",
  padding: "18px",
  display: "grid",
  gap: "14px",
};

const assetCopyStyle = {
  color: "#d4d4d4",
  lineHeight: 1.7,
};

const assetControlsStyle = {
  display: "flex",
  gap: "12px",
  flexWrap: "wrap",
};

const assetStatusPillStyle = {
  width: "fit-content",
  borderRadius: "999px",
  padding: "8px 12px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  border: "1px solid transparent",
};

const assetStatusPillReadyStyle = {
  background: "rgba(20,83,45,0.24)",
  borderColor: "rgba(34,197,94,0.24)",
  color: "#bbf7d0",
};

const assetStatusPillLockedStyle = {
  background: "rgba(250,204,21,0.12)",
  borderColor: "rgba(250,204,21,0.18)",
  color: "#fde68a",
};

const uploadButtonStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#171717",
  color: "var(--company-text-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "14px",
  padding: "12px 16px",
  fontWeight: 700,
  cursor: "pointer",
};

const disabledUploadButtonStyle = {
  opacity: 0.68,
  cursor: "not-allowed",
};

const hiddenInputStyle = {
  display: "none",
};

const previewCardStyle = {
  background: "#111111",
  border: "1px solid #262626",
  borderRadius: "20px",
  padding: "18px",
  display: "grid",
  gap: "16px",
};

const previewHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: "16px",
  alignItems: "start",
  flexWrap: "wrap",
};

const previewTitleStyle = {
  color: "var(--company-text-color)",
  fontSize: "18px",
  fontWeight: 800,
};

const previewCopyStyle = {
  color: "#d4d4d4",
  marginTop: "6px",
  lineHeight: 1.6,
};

const previewPillStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "rgba(250,204,21,0.12)",
  border: "1px solid rgba(250,204,21,0.18)",
  color: "#fde68a",
  borderRadius: "999px",
  padding: "8px 12px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const previewSurfaceStyle = {
  borderRadius: "18px",
  padding: "18px",
  backgroundSize: "cover",
  backgroundPosition: "center",
};

const previewPanelStyle = {
  borderRadius: "18px",
  padding: "18px",
  border: "1px solid rgba(255,255,255,0.08)",
};

const previewBrandRowStyle = {
  display: "flex",
  gap: "14px",
  alignItems: "center",
  flexWrap: "wrap",
};

const previewLogoStyle = {
  display: "block",
  width: "84px",
  height: "84px",
  objectFit: "contain",
  background: "rgba(0,0,0,0.2)",
  borderRadius: "16px",
  padding: "8px",
};

const previewLogoPlaceholderStyle = {
  width: "84px",
  height: "84px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "16px",
  border: "1px dashed currentColor",
  fontSize: "14px",
  fontWeight: 800,
};

const previewEyebrowStyle = {
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
};

const previewHeadingStyle = {
  marginTop: "6px",
  fontSize: "28px",
  fontWeight: 800,
  lineHeight: 1.1,
};

const previewDividerStyle = {
  width: "160px",
  height: "3px",
  borderRadius: "999px",
  marginTop: "18px",
};

const previewButtonRowStyle = {
  display: "flex",
  gap: "12px",
  flexWrap: "wrap",
  marginTop: "18px",
};

const previewSparkRowStyle = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
  marginTop: "18px",
};

const previewSparkStyle = {
  width: "18px",
  height: "18px",
  borderRadius: "999px",
  boxShadow: "0 0 14px currentColor",
};

const previewButtonStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  border: "1px solid transparent",
  borderRadius: "14px",
  padding: "12px 18px",
  fontWeight: 800,
};

const previewTagStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "999px",
  padding: "10px 14px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const formActionsStyle = {
  display: "flex",
  justifyContent: "flex-end",
  gap: "12px",
  flexWrap: "wrap",
};

const primaryButtonStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "var(--company-primary-color)",
  color: "var(--company-secondary-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "16px",
  padding: "14px 18px",
  fontSize: "14px",
  fontWeight: 800,
  cursor: "pointer",
  textDecoration: "none",
};

const secondaryButtonStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#171717",
  color: "var(--company-text-color)",
  border: "1px solid #2a2a2a",
  borderRadius: "16px",
  padding: "14px 18px",
  fontSize: "14px",
  fontWeight: 700,
  cursor: "pointer",
  textDecoration: "none",
};

const dangerButtonStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "transparent",
  color: "#fca5a5",
  border: "1px solid rgba(239,68,68,0.28)",
  borderRadius: "16px",
  padding: "14px 18px",
  fontSize: "14px",
  fontWeight: 700,
  cursor: "pointer",
};

const emptyStateStyle = {
  background: "#111111",
  border: "1px dashed #3a3a3a",
  borderRadius: "18px",
  padding: "20px",
  color: "#bdbdbd",
  textAlign: "center",
  lineHeight: 1.7,
};
