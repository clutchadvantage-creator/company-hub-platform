import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import SectionTitle from "../components/SectionTitle";
import { useAdminSession } from "../context/adminSessionContext";
import {
  changeAdminPassword,
  downloadAdminBackup,
  fetchAdminLogs,
} from "../services/adminApi";
import {
  fetchDashboardAdminConfig,
  updateDashboardAdminConfig,
  uploadDashboardResourceFile,
} from "../services/dashboardApi";
import { fetchSubmissions } from "../services/formsApi";

const DEFAULT_VISIBLE_LOG_COUNT = 8;

function createAnniversaryEntry() {
  return {
    id: `anniv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: "",
    hireDate: "",
    department: "",
  };
}

function createJobOpening() {
  return {
    id: `opening-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: "",
    department: "",
    location: "",
    shift: "",
    summary: "",
    applyInstructions: "",
  };
}

function createEmployeeResource(type = "text") {
  return {
    id: `resource-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    text: "",
    url: "",
    fileName: "",
  };
}

function createEmergencyContact() {
  return {
    label: "",
    value: "",
  };
}

function normalizeResourceUrl(url) {
  const trimmedUrl = url.trim();

  if (!trimmedUrl) {
    return "";
  }

  if (/^(https?:\/\/|mailto:|tel:|\/)/i.test(trimmedUrl)) {
    return trimmedUrl;
  }

  return `https://${trimmedUrl}`;
}

function formatAnniversaryYears(yearCount) {
  if (yearCount === 1) {
    return "1 Year";
  }

  return `${yearCount} Years`;
}

function buildAnniversaryPreview(config) {
  const serverDateValue =
    config.serverDate || new Date().toISOString().slice(0, 10);
  const [serverYear, serverMonth, serverDay] = serverDateValue
    .split("-")
    .map((value) => Number(value));

  const hasValidServerDate = [serverYear, serverMonth, serverDay].every(
    Number.isFinite,
  );

  if (hasValidServerDate && config.anniversaryEntries.length) {
    return config.anniversaryEntries
      .flatMap((entry) => {
        const [hireYear, hireMonth, hireDay] = entry.hireDate
          .split("-")
          .map((value) => Number(value));

        if (![hireYear, hireMonth, hireDay].every(Number.isFinite)) {
          return [];
        }

        if (hireMonth !== serverMonth || hireDay !== serverDay) {
          return [];
        }

        return [
          {
            name: entry.name.trim() || "Employee",
            years: formatAnniversaryYears(
              Math.max(serverYear - hireYear, 0),
            ),
          },
        ];
      })
      .sort((firstItem, secondItem) =>
        firstItem.name.localeCompare(secondItem.name),
      );
  }

  return [];
}

function formatActivityTimestamp(value) {
  if (!value) {
    return "Unknown time";
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return value;
  }

  const timeText = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(parsedDate);
  const dateText = new Intl.DateTimeFormat("en-US", {
    month: "numeric",
    day: "numeric",
    year: "numeric",
  }).format(parsedDate);

  return `${timeText} on ${dateText}`;
}

function createDefaultDashboardConfig() {
  return {
    daysWithoutIncident: "",
    lastSafetyMeeting: "",
    nextSafetyMeeting: "",
    currentSafetyAlert: "",
    announcements: [],
    currentJobOpenings: [],
    employeeResources: [],
    anniversaryEntries: [],
    todaysWorkAnniversaries: [],
    emergencyContacts: [],
    adminNotifications: [],
    employeeMessages: [],
    serverDate: "",
  };
}

function createDefaultLogSummary() {
  return {
    activeEntryCount: 0,
    archiveEntryCount: 0,
    archiveFileCount: 0,
    retentionDays: 60,
    activeEntryCap: 0,
  };
}

export default function Admin() {
  const { adminName, signOut, refreshSession } = useAdminSession();
  const [dashboardConfig, setDashboardConfig] = useState(
    createDefaultDashboardConfig(),
  );
  const [auditLogs, setAuditLogs] = useState([]);
  const [logSummary, setLogSummary] = useState(createDefaultLogSummary());
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingLogs, setIsLoadingLogs] = useState(true);
  const [isLoadingInboxCount, setIsLoadingInboxCount] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloadingBackup, setIsDownloadingBackup] = useState(false);
  const [uploadingResourceId, setUploadingResourceId] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [logErrorMessage, setLogErrorMessage] = useState("");
  const [passwordFeedback, setPasswordFeedback] = useState(null);
  const [newRequestsCount, setNewRequestsCount] = useState(0);
  const [isLogExpanded, setIsLogExpanded] = useState(false);
  const [visibleLogCount, setVisibleLogCount] = useState(DEFAULT_VISIBLE_LOG_COUNT);
  const [expandedLogEntryIds, setExpandedLogEntryIds] = useState([]);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState(() => ({
    name: adminName || "",
    currentPassword: "",
    newPassword: "",
  }));

  useEffect(() => {
    loadDashboardConfig();
    loadAuditLogs();
    loadRequestInboxSummary();
  }, []);

  useEffect(() => {
    if (!statusMessage) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setStatusMessage(null);
    }, 5000);

    return () => window.clearTimeout(timeoutId);
  }, [statusMessage]);

  useEffect(() => {
    if (!passwordFeedback) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setPasswordFeedback(null);
    }, 5000);

    return () => window.clearTimeout(timeoutId);
  }, [passwordFeedback]);

  async function loadDashboardConfig() {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const data = await fetchDashboardAdminConfig();
      setDashboardConfig({
        ...createDefaultDashboardConfig(),
        ...data,
      });
    } catch (error) {
      setErrorMessage(error.message || "Unable to load dashboard settings.");
    } finally {
      setIsLoading(false);
    }
  }

  async function loadAuditLogs() {
    setIsLoadingLogs(true);
    setLogErrorMessage("");

    try {
      const data = await fetchAdminLogs();
      const nextLogs = Array.isArray(data?.logs) ? data.logs : [];
      setAuditLogs(nextLogs);
      setLogSummary({
        ...createDefaultLogSummary(),
        ...(data?.summary || {}),
      });
      setExpandedLogEntryIds((currentIds) =>
        currentIds.filter((entryId) =>
          nextLogs.some((entry) => entry.id === entryId),
        ),
      );
    } catch (error) {
      setLogErrorMessage(error.message || "Unable to load the activity log.");
    } finally {
      setIsLoadingLogs(false);
    }
  }

  function handleToggleLogViewer() {
    if (isLogExpanded) {
      setIsLogExpanded(false);
      setVisibleLogCount(DEFAULT_VISIBLE_LOG_COUNT);
      setExpandedLogEntryIds([]);
      return;
    }

    setIsLogExpanded(true);
  }

  function handleToggleLogEntry(entryId) {
    setExpandedLogEntryIds((currentIds) =>
      currentIds.includes(entryId)
        ? currentIds.filter((currentId) => currentId !== entryId)
        : [...currentIds, entryId],
    );
  }

  function handleShowMoreLogs() {
    setVisibleLogCount((currentCount) =>
      Math.min(currentCount + DEFAULT_VISIBLE_LOG_COUNT, auditLogs.length),
    );
  }

  function handleShowFewerLogs() {
    setVisibleLogCount(DEFAULT_VISIBLE_LOG_COUNT);
    setExpandedLogEntryIds((currentIds) =>
      currentIds.filter((entryId) =>
        auditLogs
          .slice(0, DEFAULT_VISIBLE_LOG_COUNT)
          .some((entry) => entry.id === entryId),
      ),
    );
  }

  async function loadRequestInboxSummary() {
    setIsLoadingInboxCount(true);

    try {
      const response = await fetchSubmissions();
      const allSubmissions = Array.isArray(response?.items) ? response.items : [];
      setNewRequestsCount(
        allSubmissions.filter((submission) => submission.status === "New").length,
      );
    } catch {
      setNewRequestsCount(0);
    } finally {
      setIsLoadingInboxCount(false);
    }
  }

  function updatePasswordField(fieldName, value) {
    setPasswordForm((currentForm) => ({
      ...currentForm,
      [fieldName]: value,
    }));
  }

  async function handleChangeAdminPassword(event) {
    event.preventDefault();
    const submittedName = passwordForm.name.trim();

    if (!submittedName) {
      setPasswordFeedback({
        type: "error",
        text: "Enter your admin name before changing the password.",
      });
      return;
    }

    if (submittedName !== adminName) {
      setPasswordFeedback({
        type: "error",
        text: "Enter the same admin name that is currently signed in.",
      });
      return;
    }

    if (!passwordForm.currentPassword) {
      setPasswordFeedback({
        type: "error",
        text: "Enter the current admin password before saving a new one.",
      });
      return;
    }

    if (!passwordForm.newPassword) {
      setPasswordFeedback({
        type: "error",
        text: "Enter a new admin password before saving.",
      });
      return;
    }

    if (passwordForm.newPassword.length < 10) {
      setPasswordFeedback({
        type: "error",
        text: "New admin password must be at least 10 characters long.",
      });
      return;
    }

    if (passwordForm.newPassword === passwordForm.currentPassword) {
      setPasswordFeedback({
        type: "error",
        text: "New admin password must be different from the current password.",
      });
      return;
    }

    setIsChangingPassword(true);
    setPasswordFeedback(null);

    try {
      const response = await changeAdminPassword({
        name: submittedName,
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });

      if (response?.session) {
        refreshSession(response.session);
      }

      setPasswordForm({
        name: submittedName,
        currentPassword: "",
        newPassword: "",
      });
      setPasswordFeedback({
        type: "success",
        text:
          response?.message ||
          "Admin password updated successfully.",
      });
      await loadAuditLogs();
    } catch (error) {
      setPasswordFeedback({
        type: "error",
        text:
          error.message || "Unable to change the admin password right now.",
      });
    } finally {
      setIsChangingPassword(false);
    }
  }

  async function handleDownloadBackup() {
    setIsDownloadingBackup(true);
    setErrorMessage("");
    setStatusMessage(null);

    try {
      const { blob, fileName } = await downloadAdminBackup();
      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = objectUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(objectUrl);

      setStatusMessage({
        type: "success",
        text: "System backup downloaded successfully.",
      });
      await loadAuditLogs();
    } catch (error) {
      setErrorMessage(error.message || "Unable to download the backup.");
    } finally {
      setIsDownloadingBackup(false);
    }
  }

  function updateDashboardField(fieldName, value) {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      [fieldName]: value,
    }));
  }

  function clearDashboardField(fieldName) {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      [fieldName]: "",
    }));
  }

  function clearSafetySnapshot() {
    if (
      !window.confirm(
        "Delete all saved safety snapshot values from the dashboard draft?",
      )
    ) {
      return;
    }

    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      daysWithoutIncident: "",
      lastSafetyMeeting: "",
      nextSafetyMeeting: "",
      currentSafetyAlert: "",
    }));
  }

  function handleAnnouncementChange(index, value) {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      announcements: currentConfig.announcements.map((item, itemIndex) =>
        itemIndex === index ? value : item,
      ),
    }));
  }

  function addAnnouncement() {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      announcements: [...currentConfig.announcements, ""],
    }));
  }

  function removeAnnouncement(index) {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      announcements: currentConfig.announcements.filter(
        (_, itemIndex) => itemIndex !== index,
      ),
    }));
  }

  function clearAnnouncements() {
    if (
      !window.confirm(
        "Delete every company announcement from the dashboard draft?",
      )
    ) {
      return;
    }

    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      announcements: [],
    }));
  }

  function handleJobOpeningChange(index, fieldName, value) {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      currentJobOpenings: currentConfig.currentJobOpenings.map(
        (entry, entryIndex) =>
          entryIndex === index
            ? {
                ...entry,
                [fieldName]: value,
              }
            : entry,
      ),
    }));
  }

  function addJobOpening() {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      currentJobOpenings: [...currentConfig.currentJobOpenings, createJobOpening()],
    }));
  }

  function removeJobOpening(index) {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      currentJobOpenings: currentConfig.currentJobOpenings.filter(
        (_, entryIndex) => entryIndex !== index,
      ),
    }));
  }

  function clearJobOpenings() {
    if (
      !window.confirm(
        "Delete every current job opening from the dashboard draft?",
      )
    ) {
      return;
    }

    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      currentJobOpenings: [],
    }));
  }

  function handleEmployeeResourceChange(index, fieldName, value) {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      employeeResources: currentConfig.employeeResources.map(
        (item, itemIndex) =>
          itemIndex === index
            ? {
                ...item,
                [fieldName]: value,
              }
            : item,
      ),
    }));
  }

  function updateEmployeeResourceType(index, type) {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      employeeResources: currentConfig.employeeResources.map(
        (resource, itemIndex) =>
          itemIndex === index
            ? {
                ...createEmployeeResource(type),
                id: resource.id,
                text:
                  type === "text" || type === "link"
                    ? resource.text
                    : resource.fileName || resource.text,
              }
            : resource,
      ),
    }));
  }

  function addEmployeeResource(type = "text") {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      employeeResources: [
        ...currentConfig.employeeResources,
        createEmployeeResource(type),
      ],
    }));
  }

  function removeEmployeeResource(index) {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      employeeResources: currentConfig.employeeResources.filter(
        (_, itemIndex) => itemIndex !== index,
      ),
    }));
  }

  function clearEmployeeResources() {
    if (
      !window.confirm(
        "Delete every employee resource from the dashboard draft?",
      )
    ) {
      return;
    }

    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      employeeResources: [],
    }));
  }

  async function handleEmployeeResourceFileUpload(index, file) {
    if (!file) {
      return;
    }

    const resourceId = dashboardConfig.employeeResources[index]?.id;

    if (!resourceId) {
      setErrorMessage("Unable to upload the resource file right now.");
      return;
    }

    setUploadingResourceId(resourceId);
    setErrorMessage("");
    setStatusMessage(null);

    try {
      const response = await uploadDashboardResourceFile(file);
      const uploadedResource = response.resource;

      setDashboardConfig((currentConfig) => ({
        ...currentConfig,
        employeeResources: currentConfig.employeeResources.map(
          (resource, itemIndex) =>
            itemIndex === index
              ? {
                  ...resource,
                  type: "file",
                  text: resource.text || uploadedResource.fileName,
                  url: uploadedResource.url,
                  fileName: uploadedResource.fileName,
                }
              : resource,
        ),
      }));

      setStatusMessage({
        type: "success",
        text:
          response.message ||
          "Resource file uploaded successfully. Save dashboard changes to publish it.",
      });
      await loadAuditLogs();
    } catch (error) {
      setErrorMessage(error.message || "Unable to upload the resource file.");
    } finally {
      setUploadingResourceId(null);
    }
  }

  function handleAnniversaryChange(index, fieldName, value) {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      anniversaryEntries: currentConfig.anniversaryEntries.map((entry, entryIndex) =>
        entryIndex === index
          ? {
              ...entry,
              [fieldName]: value,
            }
          : entry,
      ),
    }));
  }

  function addAnniversaryEntry() {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      anniversaryEntries: [
        ...currentConfig.anniversaryEntries,
        createAnniversaryEntry(),
      ],
    }));
  }

  function removeAnniversaryEntry(index) {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      anniversaryEntries: currentConfig.anniversaryEntries.filter(
        (_, entryIndex) => entryIndex !== index,
      ),
    }));
  }

  function clearAnniversaryEntries() {
    if (
      !window.confirm(
        "Delete every date-based work anniversary entry from the dashboard draft?",
      )
    ) {
      return;
    }

    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      anniversaryEntries: [],
    }));
  }

  function handleEmergencyContactChange(index, fieldName, value) {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      emergencyContacts: currentConfig.emergencyContacts.map((entry, entryIndex) =>
        entryIndex === index
          ? {
              ...entry,
              [fieldName]: value,
            }
          : entry,
      ),
    }));
  }

  function addEmergencyContact() {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      emergencyContacts: [
        ...currentConfig.emergencyContacts,
        createEmergencyContact(),
      ],
    }));
  }

  function removeEmergencyContact(index) {
    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      emergencyContacts: currentConfig.emergencyContacts.filter(
        (_, entryIndex) => entryIndex !== index,
      ),
    }));
  }

  function clearEmergencyContacts() {
    if (
      !window.confirm(
        "Delete every emergency contact from the dashboard draft?",
      )
    ) {
      return;
    }

    setDashboardConfig((currentConfig) => ({
      ...currentConfig,
      emergencyContacts: [],
    }));
  }

  async function handleSaveDashboard() {
    setIsSaving(true);
    setErrorMessage("");
    setStatusMessage(null);

    const invalidAnniversaryEntry = dashboardConfig.anniversaryEntries.find(
      (entry) => {
        const hasAnyValue = entry.name.trim() || entry.hireDate || entry.department.trim();

        return hasAnyValue && (!entry.name.trim() || !entry.hireDate);
      },
    );

    if (invalidAnniversaryEntry) {
      setErrorMessage(
        "Each anniversary entry needs at least an employee name and hire date before saving.",
      );
      setIsSaving(false);
      return;
    }

    const invalidJobOpening = dashboardConfig.currentJobOpenings.find((entry) => {
      const hasAnyValue =
        entry.title.trim() ||
        entry.department.trim() ||
        entry.location.trim() ||
        entry.shift.trim() ||
        entry.summary.trim() ||
        entry.applyInstructions.trim();

      return hasAnyValue && (!entry.title.trim() || !entry.department.trim());
    });

    if (invalidJobOpening) {
      setErrorMessage(
        "Each job opening needs at least a title and department before saving.",
      );
      setIsSaving(false);
      return;
    }

    const invalidEmployeeResource = dashboardConfig.employeeResources.find(
      (resource) => {
        const resourceText = resource.text?.trim() || "";
        const resourceUrl = resource.url?.trim() || "";
        const fileName = resource.fileName?.trim() || "";
        const hasAnyValue = resourceText || resourceUrl || fileName;

        if (!hasAnyValue) {
          return false;
        }

        if (resource.type === "text") {
          return !resourceText;
        }

        if (resource.type === "link") {
          return !resourceText || !resourceUrl;
        }

        return !resourceUrl || !fileName;
      },
    );

    if (invalidEmployeeResource) {
      setErrorMessage(
        "Each employee resource must be complete before saving. Text needs content, links need a label and URL, and documents need an uploaded file.",
      );
      setIsSaving(false);
      return;
    }

    const invalidEmergencyContact = dashboardConfig.emergencyContacts.find(
      (entry) => {
        const hasAnyValue = entry.label?.trim() || entry.value?.trim();

        return hasAnyValue && (!entry.label?.trim() || !entry.value?.trim());
      },
    );

    if (invalidEmergencyContact) {
      setErrorMessage(
        "Each emergency contact needs both a label and value before saving.",
      );
      setIsSaving(false);
      return;
    }

    const payload = {
      ...dashboardConfig,
      announcements: dashboardConfig.announcements
        .map((item) => item.trim())
        .filter(Boolean),
      currentJobOpenings: dashboardConfig.currentJobOpenings
        .map((entry) => ({
          id: entry.id || createJobOpening().id,
          title: entry.title.trim(),
          department: entry.department.trim(),
          location: entry.location.trim(),
          shift: entry.shift.trim(),
          summary: entry.summary.trim(),
          applyInstructions: entry.applyInstructions.trim(),
        }))
        .filter((entry) => entry.title && entry.department),
      employeeResources: dashboardConfig.employeeResources
        .flatMap((resource) => {
          const resourceText = resource.text?.trim() || "";
          const resourceUrl = resource.url?.trim() || "";
          const fileName = resource.fileName?.trim() || "";

          if (!resourceText && !resourceUrl && !fileName) {
            return [];
          }

          if (resource.type === "text") {
            return [
              {
                id: resource.id || createEmployeeResource("text").id,
                type: "text",
                text: resourceText,
                url: "",
                fileName: "",
              },
            ];
          }

          if (resource.type === "link") {
            return [
              {
                id: resource.id || createEmployeeResource("link").id,
                type: "link",
                text: resourceText,
                url: normalizeResourceUrl(resourceUrl),
                fileName: "",
              },
            ];
          }

          return [
            {
              id: resource.id || createEmployeeResource("file").id,
              type: "file",
              text: resourceText || fileName,
              url: resourceUrl,
              fileName,
            },
          ];
        }),
      anniversaryEntries: dashboardConfig.anniversaryEntries
        .map((entry) => ({
          id: entry.id || createAnniversaryEntry().id,
          name: entry.name.trim(),
          hireDate: entry.hireDate,
          department: entry.department.trim(),
        }))
        .filter((entry) => entry.name && entry.hireDate),
      emergencyContacts: dashboardConfig.emergencyContacts
        .map((entry) => ({
          label: entry.label?.trim() || "",
          value: entry.value?.trim() || "",
        }))
        .filter((entry) => entry.label && entry.value),
    };

    try {
      const response = await updateDashboardAdminConfig(payload);
      setDashboardConfig({
        ...createDefaultDashboardConfig(),
        ...response.data,
      });
      setStatusMessage({
        type: "success",
        text: response.message || "Dashboard content saved successfully.",
      });
      await loadAuditLogs();
    } catch (error) {
      setErrorMessage(error.message || "Unable to save dashboard settings.");
    } finally {
      setIsSaving(false);
    }
  }

  const todaysWorkAnniversaries = buildAnniversaryPreview(dashboardConfig);
  const visibleAuditLogs = auditLogs.slice(0, visibleLogCount);
  const hasMoreAuditLogs = auditLogs.length > visibleAuditLogs.length;
  const logViewerSummaryText = `Entries older than ${logSummary.retentionDays} days are automatically moved into backend archive dump files to keep the live log cleaner.`;

  return (
    <>
      <section style={heroStyle}>
        <div style={{ maxWidth: "720px" }}>
          <p style={eyebrowStyle}>Admin Workspace</p>
          <h2 style={titleStyle}>Live Dashboard</h2>
          <p style={copyStyle}>
            Update company announcements, internal job openings, safety
            snapshot details, and work anniversary schedules from one place
            with full add, edit, clear, and delete controls, plus manage
            employee resources as text, links, or uploaded documents and
            update emergency contacts shown on the dashboard.
          </p>

          <p style={draftCopyStyle}>
            Nothing updates on the live dashboard until you save your draft changes.
          </p>

          <p style={sessionStampStyle}>Signed in as {adminName}</p>
        </div>

        <div style={heroActionsStyle}>
          <Link to="/admin/inbox" data-ui-button="true" style={requestInboxLinkStyle}>
            <span style={requestInboxTextWrapStyle}>
              <span style={requestInboxTitleStyle}>Request Inbox</span>
              <span style={requestInboxCopyStyle}>
                Review, acknowledge, edit, and close submitted forms.
              </span>
            </span>

            <span
              style={{
                ...requestInboxBadgeStyle,
                ...(newRequestsCount
                  ? requestInboxBadgeAlertStyle
                  : requestInboxBadgeQuietStyle),
              }}
            >
              {isLoadingInboxCount ? "Checking..." : `${newRequestsCount} New`}
            </span>
          </Link>

          <Link
            to="/admin/settings"
            data-ui-button="true"
            style={secondaryButtonStyle}
          >
            Settings
          </Link>

          <button type="button" style={secondaryButtonStyle} onClick={loadDashboardConfig}>
            Reload Dashboard Data
          </button>

          <button
            type="button"
            style={secondaryButtonStyle}
            onClick={handleDownloadBackup}
            disabled={isDownloadingBackup}
          >
            {isDownloadingBackup ? "Preparing Backup..." : "Download Backup"}
          </button>

          <button
            type="button"
            style={primaryButtonStyle}
            onClick={handleSaveDashboard}
            disabled={isSaving || isLoading}
          >
            {isSaving ? "Saving..." : "Save Dashboard Changes"}
          </button>

          <button type="button" style={secondaryButtonStyle} onClick={signOut}>
            Sign Out
          </button>
        </div>
      </section>

      {statusMessage ? (
        <section
          style={{
            ...bannerStyle,
            ...(statusMessage.type === "error" ? errorBannerStyle : {}),
          }}
        >
          {statusMessage.text}
        </section>
      ) : null}

      {errorMessage ? (
        <section style={{ ...bannerStyle, ...errorBannerStyle }}>
          {errorMessage}
        </section>
      ) : null}

      {isLoading ? (
        <section style={panelStyle}>Loading dashboard editor...</section>
      ) : (
        <>
          <section style={panelStyle}>
            <div style={panelActionHeaderStyle}>
              <SectionTitle
                eyebrow="Security"
                title="Admin Password"
                as="h3"
                titleStyle={panelTitleStyle}
                description="Change the shared admin password for this company hub. Passwords are stored as salted hashes, and active admin sessions are rotated after an update."
                containerStyle={sectionTitleContainerStyle}
              />
            </div>

            <p style={panelNoteStyle}>
              Enter your signed-in admin name, the current password, and the
              new password you want to use. For safety, use at least 10
              characters and avoid reusing the current password.
            </p>

            {passwordFeedback ? (
              <div
                style={{
                  ...bannerStyle,
                  ...(passwordFeedback.type === "error"
                    ? errorBannerStyle
                    : successBannerStyle),
                  marginBottom: "18px",
                }}
              >
                {passwordFeedback.text}
              </div>
            ) : null}

            <form onSubmit={handleChangeAdminPassword} style={stackStyle}>
              <div style={editorGridStyle}>
                <label style={fieldStyle}>
                  <div style={fieldHeaderStyle}>
                    <span style={fieldLabelStyle}>Admin Name</span>
                  </div>
                  <input
                    type="text"
                    value={passwordForm.name}
                    onChange={(event) =>
                      updatePasswordField("name", event.target.value)
                    }
                    style={inputStyle}
                    autoComplete="name"
                    placeholder="Enter the signed-in admin name"
                  />
                </label>

                <label style={fieldStyle}>
                  <div style={fieldHeaderStyle}>
                    <span style={fieldLabelStyle}>Current Password</span>
                  </div>
                  <input
                    type="password"
                    value={passwordForm.currentPassword}
                    onChange={(event) =>
                      updatePasswordField(
                        "currentPassword",
                        event.target.value,
                      )
                    }
                    style={inputStyle}
                    autoComplete="current-password"
                    placeholder="Enter the current admin password"
                  />
                </label>

                <label style={fieldStyle}>
                  <div style={fieldHeaderStyle}>
                    <span style={fieldLabelStyle}>New Password</span>
                  </div>
                  <input
                    type="password"
                    value={passwordForm.newPassword}
                    onChange={(event) =>
                      updatePasswordField("newPassword", event.target.value)
                    }
                    style={inputStyle}
                    autoComplete="new-password"
                    placeholder="Enter a new admin password"
                  />
                </label>
              </div>

              <div style={actionGroupStyle}>
                <button
                  type="submit"
                  style={primaryButtonStyle}
                  disabled={isChangingPassword}
                >
                  {isChangingPassword ? "Updating Password..." : "Update Password"}
                </button>
              </div>
            </form>
          </section>

          <section style={panelStyle}>
            <div style={panelActionHeaderStyle}>
              <SectionTitle
                eyebrow="Safety Snapshot"
                title="Safety Snapshot Settings"
                as="h3"
                titleStyle={panelTitleStyle}
                description="Edit, clear, and replace the safety values shown on the dashboard without touching backend files."
                containerStyle={sectionTitleContainerStyle}
              />

              <div style={actionGroupStyle}>
                <button
                  type="button"
                  style={dangerButtonStyle}
                  onClick={clearSafetySnapshot}
                >
                  Delete All Values
                </button>
              </div>
            </div>

            <p style={panelNoteStyle}>
              Changes stay in the admin draft until you save them. Clearing a
              field removes it from the live dashboard after you save the update.
            </p>

            <div style={editorGridStyle}>
              <label style={fieldStyle}>
                <div style={fieldHeaderStyle}>
                  <span style={fieldLabelStyle}>Days Without Incident</span>
                  <button
                    type="button"
                    style={inlineActionButtonStyle}
                    onClick={() => clearDashboardField("daysWithoutIncident")}
                  >
                    Clear
                  </button>
                </div>
                <input
                  type="text"
                  value={dashboardConfig.daysWithoutIncident}
                  onChange={(event) =>
                    updateDashboardField("daysWithoutIncident", event.target.value)
                  }
                  style={inputStyle}
                />
              </label>

              <label style={fieldStyle}>
                <div style={fieldHeaderStyle}>
                  <span style={fieldLabelStyle}>Last Safety Meeting</span>
                  <button
                    type="button"
                    style={inlineActionButtonStyle}
                    onClick={() => clearDashboardField("lastSafetyMeeting")}
                  >
                    Clear
                  </button>
                </div>
                <input
                  type="text"
                  value={dashboardConfig.lastSafetyMeeting}
                  onChange={(event) =>
                    updateDashboardField("lastSafetyMeeting", event.target.value)
                  }
                  style={inputStyle}
                />
              </label>

              <label style={fieldStyle}>
                <div style={fieldHeaderStyle}>
                  <span style={fieldLabelStyle}>Next Safety Meeting</span>
                  <button
                    type="button"
                    style={inlineActionButtonStyle}
                    onClick={() => clearDashboardField("nextSafetyMeeting")}
                  >
                    Clear
                  </button>
                </div>
                <input
                  type="text"
                  value={dashboardConfig.nextSafetyMeeting}
                  onChange={(event) =>
                    updateDashboardField("nextSafetyMeeting", event.target.value)
                  }
                  style={inputStyle}
                />
              </label>

              <label style={{ ...fieldStyle, gridColumn: "1 / -1" }}>
                <div style={fieldHeaderStyle}>
                  <span style={fieldLabelStyle}>Current Safety Alert</span>
                  <button
                    type="button"
                    style={inlineActionButtonStyle}
                    onClick={() => clearDashboardField("currentSafetyAlert")}
                  >
                    Clear
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={dashboardConfig.currentSafetyAlert}
                  onChange={(event) =>
                    updateDashboardField("currentSafetyAlert", event.target.value)
                  }
                  style={inputStyle}
                />
              </label>
            </div>
          </section>

          <section style={panelStyle}>
            <div style={panelActionHeaderStyle}>
              <SectionTitle
                eyebrow="Announcements"
                title="Company Announcements"
                as="h3"
                titleStyle={panelTitleStyle}
                description="Add, edit, remove, or clear announcement entries before publishing them to the dashboard."
                containerStyle={sectionTitleContainerStyle}
              />

              <div style={actionGroupStyle}>
                <button
                  type="button"
                  style={secondaryButtonStyle}
                  onClick={addAnnouncement}
                >
                  Add Announcement
                </button>

                <button
                  type="button"
                  style={dangerButtonStyle}
                  onClick={clearAnnouncements}
                >
                  Delete All
                </button>
              </div>
            </div>

            {dashboardConfig.announcements.length ? (
              <div style={stackStyle}>
                {dashboardConfig.announcements.map((announcement, index) => (
                  <div key={`announcement-${index}`} style={listRowStyle}>
                    <textarea
                      rows={3}
                      value={announcement}
                      onChange={(event) =>
                        handleAnnouncementChange(index, event.target.value)
                      }
                      style={{ ...inputStyle, flex: 1 }}
                    />

                    <button
                      type="button"
                      style={removeButtonStyle}
                      onClick={() => removeAnnouncement(index)}
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div style={emptyStateStyle}>
                No announcements saved yet. Add one to display it on the dashboard.
              </div>
            )}
          </section>

          <section style={panelStyle}>
            <div style={panelActionHeaderStyle}>
              <SectionTitle
                eyebrow="Recruiting"
                title="Current Job Openings"
                as="h3"
                titleStyle={panelTitleStyle}
                description="Post internal openings so employees can apply for different roles from the dashboard, then review those applicants in the admin inbox after you publish the update."
                containerStyle={sectionTitleContainerStyle}
              />

              <div style={actionGroupStyle}>
                <button
                  type="button"
                  style={secondaryButtonStyle}
                  onClick={addJobOpening}
                >
                  Add Opening
                </button>

                <button
                  type="button"
                  style={dangerButtonStyle}
                  onClick={clearJobOpenings}
                >
                  Delete All
                </button>
              </div>
            </div>

            {dashboardConfig.currentJobOpenings.length ? (
              <div style={stackStyle}>
                {dashboardConfig.currentJobOpenings.map((entry, index) => (
                  <div key={entry.id || `job-opening-${index}`} style={anniversaryCardStyle}>
                    <div style={jobOpeningEditorGridStyle}>
                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Job Title</span>
                        <input
                          type="text"
                          value={entry.title}
                          onChange={(event) =>
                            handleJobOpeningChange(index, "title", event.target.value)
                          }
                          style={inputStyle}
                          placeholder="Example: Maintenance Technician"
                        />
                      </label>

                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Department</span>
                        <input
                          type="text"
                          value={entry.department}
                          onChange={(event) =>
                            handleJobOpeningChange(
                              index,
                              "department",
                              event.target.value,
                            )
                          }
                          style={inputStyle}
                          placeholder="Example: Maintenance"
                        />
                      </label>

                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Location</span>
                        <input
                          type="text"
                          value={entry.location}
                          onChange={(event) =>
                            handleJobOpeningChange(index, "location", event.target.value)
                          }
                          style={inputStyle}
                          placeholder="Example: Springfield Plant"
                        />
                      </label>

                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Shift</span>
                        <input
                          type="text"
                          value={entry.shift}
                          onChange={(event) =>
                            handleJobOpeningChange(index, "shift", event.target.value)
                          }
                          style={inputStyle}
                          placeholder="Example: 1st Shift"
                        />
                      </label>
                    </div>

                    <div style={stackStyle}>
                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Opening Summary</span>
                        <textarea
                          rows={4}
                          value={entry.summary}
                          onChange={(event) =>
                            handleJobOpeningChange(index, "summary", event.target.value)
                          }
                          style={inputStyle}
                          placeholder="Describe the role, responsibilities, or experience needed."
                        />
                      </label>

                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>How To Apply</span>
                        <textarea
                          rows={3}
                          value={entry.applyInstructions}
                          onChange={(event) =>
                            handleJobOpeningChange(
                              index,
                              "applyInstructions",
                              event.target.value,
                            )
                          }
                          style={inputStyle}
                          placeholder="Example: Speak with your supervisor and email HR by Friday."
                        />
                      </label>
                    </div>

                    <div style={anniversaryActionRowStyle}>
                      <button
                        type="button"
                        style={removeButtonStyle}
                        onClick={() => removeJobOpening(index)}
                      >
                        Delete Opening
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={emptyStateStyle}>
                No current job openings are drafted yet. Add one to show it on
                the dashboard after saving.
              </div>
            )}
          </section>

          <section style={panelStyle}>
            <div style={panelActionHeaderStyle}>
              <SectionTitle
                eyebrow="Resources"
                title="Employee Resources"
                as="h3"
                titleStyle={panelTitleStyle}
                description="Create dashboard resources as text notes, clickable links, or uploaded company documents."
                containerStyle={sectionTitleContainerStyle}
              />

              <div style={actionGroupStyle}>
                <button
                  type="button"
                  style={secondaryButtonStyle}
                  onClick={() => addEmployeeResource("text")}
                >
                  Add Text
                </button>

                <button
                  type="button"
                  style={secondaryButtonStyle}
                  onClick={() => addEmployeeResource("link")}
                >
                  Add Link
                </button>

                <button
                  type="button"
                  style={secondaryButtonStyle}
                  onClick={() => addEmployeeResource("file")}
                >
                  Add Document
                </button>

                <button
                  type="button"
                  style={dangerButtonStyle}
                  onClick={clearEmployeeResources}
                >
                  Delete All
                </button>
              </div>
            </div>

            {dashboardConfig.employeeResources.length ? (
              <div style={stackStyle}>
                {dashboardConfig.employeeResources.map((resource, index) => (
                  <div key={resource.id || `resource-${index}`} style={anniversaryCardStyle}>
                    <div style={resourceHeaderStyle}>
                      <div style={resourceMetaStyle}>
                        <span style={resourceBadgeStyle}>
                          {resource.type === "text"
                            ? "Text"
                            : resource.type === "link"
                              ? "Link"
                              : "Document"}
                        </span>
                        <span style={resourceHintStyle}>
                          {resource.type === "text"
                            ? "Quick note or resource text"
                            : resource.type === "link"
                              ? "External or internal link"
                              : "Uploaded file for employees"}
                        </span>
                      </div>

                      <div style={resourceHeaderActionsStyle}>
                        <select
                          value={resource.type}
                          onChange={(event) =>
                            updateEmployeeResourceType(index, event.target.value)
                          }
                          style={selectStyle}
                        >
                          <option value="text">Text</option>
                          <option value="link">Link</option>
                          <option value="file">Document</option>
                        </select>

                        <button
                          type="button"
                          style={removeButtonStyle}
                          onClick={() => removeEmployeeResource(index)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    {resource.type === "text" ? (
                      <textarea
                        rows={3}
                        value={resource.text}
                        onChange={(event) =>
                          handleEmployeeResourceChange(
                            index,
                            "text",
                            event.target.value,
                          )
                        }
                        style={inputStyle}
                        placeholder="Enter the resource text shown on the dashboard."
                      />
                    ) : null}

                    {resource.type === "link" ? (
                      <div style={anniversaryGridStyle}>
                        <label style={fieldStyle}>
                          <span style={fieldLabelStyle}>Link Label</span>
                          <input
                            type="text"
                            value={resource.text}
                            onChange={(event) =>
                              handleEmployeeResourceChange(
                                index,
                                "text",
                                event.target.value,
                              )
                            }
                            style={inputStyle}
                            placeholder="Example: Benefits Portal"
                          />
                        </label>

                        <label style={fieldStyle}>
                          <span style={fieldLabelStyle}>URL</span>
                          <input
                            type="text"
                            value={resource.url}
                            onChange={(event) =>
                              handleEmployeeResourceChange(
                                index,
                                "url",
                                event.target.value,
                              )
                            }
                            style={inputStyle}
                            placeholder="https://..."
                          />
                        </label>
                      </div>
                    ) : null}

                    {resource.type === "file" ? (
                      <div style={stackStyle}>
                        <label style={fieldStyle}>
                          <span style={fieldLabelStyle}>Display Title</span>
                          <input
                            type="text"
                            value={resource.text}
                            onChange={(event) =>
                              handleEmployeeResourceChange(
                                index,
                                "text",
                                event.target.value,
                              )
                            }
                            style={inputStyle}
                            placeholder="Defaults to the uploaded file name if left blank."
                          />
                        </label>

                        <div style={fileUploadPanelStyle}>
                          <div>
                            <div style={fileUploadTitleStyle}>
                              {resource.fileName || "No document uploaded yet"}
                            </div>
                            <div style={fileUploadCopyStyle}>
                              Upload a PDF, DOCX, spreadsheet, or other company file for employees to open from the dashboard.
                            </div>
                          </div>

                          <div style={fileUploadActionsStyle}>
                            {resource.url ? (
                              <a
                                href={resource.url}
                                target="_blank"
                                rel="noreferrer"
                                style={resourceLinkStyle}
                              >
                                Open Uploaded File
                              </a>
                            ) : null}

                            <label style={uploadButtonStyle}>
                              {uploadingResourceId === resource.id
                                ? "Uploading..."
                                : resource.fileName
                                  ? "Replace File"
                                  : "Upload File"}
                              <input
                                type="file"
                                style={hiddenFileInputStyle}
                                disabled={uploadingResourceId === resource.id}
                                onChange={(event) => {
                                  const [file] = event.target.files ?? [];

                                  if (file) {
                                    handleEmployeeResourceFileUpload(index, file);
                                  }

                                  event.target.value = "";
                                }}
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <div style={emptyStateStyle}>
                No employee resources saved yet. Add resources to publish them
                on the dashboard.
              </div>
            )}
          </section>

          <section style={panelStyle}>
            <div style={panelActionHeaderStyle}>
              <SectionTitle
                eyebrow="Anniversaries"
                title="Work Anniversary Scheduler"
                as="h3"
                titleStyle={panelTitleStyle}
                description="Manage the date-based anniversary list that appears only on matching month and day dates."
                containerStyle={sectionTitleContainerStyle}
              />

              <div style={actionGroupStyle}>
                <button
                  type="button"
                  style={secondaryButtonStyle}
                  onClick={addAnniversaryEntry}
                >
                  Add Anniversary
                </button>

                <button
                  type="button"
                  style={dangerButtonStyle}
                  onClick={clearAnniversaryEntries}
                >
                  Delete All Scheduled
                </button>
              </div>
            </div>

            <div style={previewPanelStyle}>
              <strong style={previewTitleStyle}>
                Dashboard preview for {dashboardConfig.serverDate || "today"}
              </strong>

              {todaysWorkAnniversaries.length ? (
                <div style={previewListStyle}>
                  {todaysWorkAnniversaries.map((item, index) => (
                    <div key={`preview-item-${index}`} style={previewItemStyle}>
                      <span>{item.name}</span>
                      <strong style={{ color: "var(--company-warning-color)" }}>
                        {item.years}
                      </strong>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={previewEmptyStyle}>
                  No work anniversaries are scheduled for the current day.
                </div>
              )}
            </div>

            <p style={panelNoteStyle}>
              Scheduled anniversaries are fully editable here. Save after any
              add, edit, or delete action to update the dashboard.
            </p>

            {dashboardConfig.anniversaryEntries.length ? (
              <div style={stackStyle}>
                {dashboardConfig.anniversaryEntries.map((entry, index) => (
                  <div key={entry.id || `anniversary-${index}`} style={anniversaryCardStyle}>
                    <div style={anniversaryGridStyle}>
                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Employee Name</span>
                        <input
                          type="text"
                          value={entry.name}
                          onChange={(event) =>
                            handleAnniversaryChange(index, "name", event.target.value)
                          }
                          style={inputStyle}
                        />
                      </label>

                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Hire Date</span>
                        <input
                          type="date"
                          value={entry.hireDate}
                          onChange={(event) =>
                            handleAnniversaryChange(index, "hireDate", event.target.value)
                          }
                          style={inputStyle}
                        />
                      </label>

                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Department</span>
                        <input
                          type="text"
                          value={entry.department}
                          onChange={(event) =>
                            handleAnniversaryChange(index, "department", event.target.value)
                          }
                          style={inputStyle}
                        />
                      </label>
                    </div>

                    <div style={anniversaryActionRowStyle}>
                      <button
                        type="button"
                        style={removeButtonStyle}
                        onClick={() => removeAnniversaryEntry(index)}
                      >
                        Delete Entry
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={emptyStateStyle}>
                No scheduled anniversaries yet. Add employees here and their
                anniversaries will appear on the dashboard only on the matching day.
              </div>
            )}
          </section>

          <section style={panelStyle}>
            <div style={panelActionHeaderStyle}>
              <SectionTitle
                eyebrow="Emergency"
                title="Emergency Contacts"
                as="h3"
                titleStyle={panelTitleStyle}
                description="Manage the emergency contact rows shown on the dashboard with editable labels and values."
                containerStyle={sectionTitleContainerStyle}
              />

              <div style={actionGroupStyle}>
                <button
                  type="button"
                  style={secondaryButtonStyle}
                  onClick={addEmergencyContact}
                >
                  Add Contact
                </button>

                <button
                  type="button"
                  style={dangerButtonStyle}
                  onClick={clearEmergencyContacts}
                >
                  Delete All
                </button>
              </div>
            </div>

            {dashboardConfig.emergencyContacts.length ? (
              <div style={stackStyle}>
                {dashboardConfig.emergencyContacts.map((contact, index) => (
                  <div
                    key={`emergency-contact-${index}`}
                    style={anniversaryCardStyle}
                  >
                    <div style={anniversaryGridStyle}>
                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Contact Label</span>
                        <input
                          type="text"
                          value={contact.label || ""}
                          onChange={(event) =>
                            handleEmergencyContactChange(
                              index,
                              "label",
                              event.target.value,
                            )
                          }
                          style={inputStyle}
                        />
                      </label>

                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Contact Value</span>
                        <input
                          type="text"
                          value={contact.value || ""}
                          onChange={(event) =>
                            handleEmergencyContactChange(
                              index,
                              "value",
                              event.target.value,
                            )
                          }
                          style={inputStyle}
                        />
                      </label>
                    </div>

                    <div style={anniversaryActionRowStyle}>
                      <button
                        type="button"
                        style={removeButtonStyle}
                        onClick={() => removeEmergencyContact(index)}
                      >
                        Delete Contact
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={emptyStateStyle}>
                No emergency contacts saved yet. Add contacts to show them on
                the dashboard.
              </div>
            )}
          </section>

          <section style={panelStyle}>
            <div style={panelActionHeaderStyle}>
              <SectionTitle
                eyebrow="Audit Trail"
                title="Admin Activity Log"
                as="h3"
                titleStyle={panelTitleStyle}
                description="Every sign-in, form submission, request update, and dashboard change is stamped here with the admin name and time."
                containerStyle={sectionTitleContainerStyle}
              />

              <div style={actionGroupStyle}>
                <span style={logViewerPillStyle}>{adminName}</span>

                <button
                  type="button"
                  style={secondaryButtonStyle}
                  onClick={handleToggleLogViewer}
                >
                  {isLogExpanded ? "Collapse Log" : "Expand Log"}
                </button>

                <button
                  type="button"
                  style={secondaryButtonStyle}
                  onClick={loadAuditLogs}
                >
                  Refresh Log
                </button>
              </div>
            </div>

            <div style={logSummaryPanelStyle}>
              <div style={logSummaryGridStyle}>
                <article style={logSummaryCardStyle}>
                  <div style={logSummaryValueStyle}>{logSummary.activeEntryCount}</div>
                  <div style={logSummaryLabelStyle}>Active Entries</div>
                </article>

                <article style={logSummaryCardStyle}>
                  <div style={logSummaryValueStyle}>{logSummary.archiveEntryCount}</div>
                  <div style={logSummaryLabelStyle}>Archived Entries</div>
                </article>

                <article style={logSummaryCardStyle}>
                  <div style={logSummaryValueStyle}>{logSummary.archiveFileCount}</div>
                  <div style={logSummaryLabelStyle}>Archive Dumps</div>
                </article>

                <article style={logSummaryCardStyle}>
                  <div style={logSummaryValueStyle}>{logSummary.retentionDays}</div>
                  <div style={logSummaryLabelStyle}>Retention Days</div>
                </article>
              </div>

              <div style={logSummaryCopyStyle}>
                {logViewerSummaryText}
                {logSummary.activeEntryCap
                  ? ` The live log is also capped at ${logSummary.activeEntryCap} recent entries before older activity is dumped into archive storage.`
                  : ""}
              </div>
            </div>

            {logErrorMessage ? (
              <div style={{ ...emptyStateStyle, ...logErrorStateStyle }}>
                {logErrorMessage}
              </div>
            ) : isLoadingLogs ? (
              <div style={emptyStateStyle}>Loading activity log...</div>
            ) : !auditLogs.length ? (
              <div style={emptyStateStyle}>
                No activity has been logged yet.
              </div>
            ) : !isLogExpanded ? (
              <div style={collapsedLogStateStyle}>
                The activity log is currently collapsed to keep the admin page
                easier to scan. Expand it whenever you want to review recent
                admin actions.
              </div>
            ) : auditLogs.length ? (
              <>
                <div style={logListStyle}>
                  {visibleAuditLogs.map((entry) => (
                    <article key={entry.id} style={logItemStyle}>
                      <div style={logItemTopRowStyle}>
                        <div style={logItemHeaderStyle}>
                          <span style={logCategoryBadgeStyle}>
                            {entry.category || "General"}
                          </span>

                          <strong style={logActionStyle}>{entry.action}</strong>
                        </div>

                        {entry.details ? (
                          <button
                            type="button"
                            style={logEntryToggleButtonStyle}
                            onClick={() => handleToggleLogEntry(entry.id)}
                          >
                            {expandedLogEntryIds.includes(entry.id)
                              ? "Hide Details"
                              : "Show Details"}
                          </button>
                        ) : null}
                      </div>

                      <div style={logMetaStyle}>
                        By: {entry.actorName || "System"} @{" "}
                        {formatActivityTimestamp(entry.occurredAt)}
                      </div>

                      {entry.details && expandedLogEntryIds.includes(entry.id) ? (
                        <div style={logDetailsStyle}>{entry.details}</div>
                      ) : null}
                    </article>
                  ))}
                </div>

                {hasMoreAuditLogs || visibleLogCount > DEFAULT_VISIBLE_LOG_COUNT ? (
                  <div style={logFooterActionsStyle}>
                    {hasMoreAuditLogs ? (
                      <button
                        type="button"
                        style={secondaryButtonStyle}
                        onClick={handleShowMoreLogs}
                      >
                        Show More
                      </button>
                    ) : null}

                    {visibleLogCount > DEFAULT_VISIBLE_LOG_COUNT ? (
                      <button
                        type="button"
                        style={secondaryButtonStyle}
                        onClick={handleShowFewerLogs}
                      >
                        Show Less
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </>
            ) : null}
          </section>
        </>
      )}
    </>
  );
}

const heroStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: "20px",
  alignItems: "center",
  background:
    "linear-gradient(135deg, rgba(127,29,29,0.72), rgba(15,15,15,0.97) 58%, rgba(250,204,21,0.12))",
  border: "1px solid rgba(250,204,21,0.16)",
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

const titleStyle = {
  margin: "12px 0 10px",
  color: "#fff",
  fontSize: "clamp(30px, 4vw, 42px)",
  lineHeight: 1.1,
};

const copyStyle = {
  margin: 0,
  color: "#e5e7eb",
  lineHeight: 1.7,
  fontSize: "16px",
};

const draftCopyStyle = {
  margin: "16px 0 0",
  color: "#fde68a",
  fontSize: "14px",
  lineHeight: 1.7,
  fontWeight: 700,
};

const sessionStampStyle = {
  margin: "14px 0 0",
  color: "#f5f5f5",
  fontSize: "14px",
  fontWeight: 700,
};

const heroActionsStyle = {
  display: "flex",
  flexWrap: "wrap",
  gap: "12px",
  justifySelf: "start",
};

const requestInboxLinkStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "16px",
  minWidth: "300px",
  background: "#171717",
  color: "#fff",
  border: "1px solid rgba(250,204,21,0.24)",
  borderRadius: "16px",
  padding: "14px 18px",
  textDecoration: "none",
};

const requestInboxTextWrapStyle = {
  display: "grid",
  gap: "4px",
};

const requestInboxTitleStyle = {
  color: "#fff",
  fontSize: "14px",
  fontWeight: 800,
};

const requestInboxCopyStyle = {
  color: "#d4d4d4",
  fontSize: "13px",
  lineHeight: 1.5,
};

const requestInboxBadgeStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "999px",
  padding: "8px 12px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  whiteSpace: "nowrap",
};

const requestInboxBadgeAlertStyle = {
  background: "rgba(250,204,21,0.14)",
  border: "1px solid rgba(250,204,21,0.24)",
  color: "#fde68a",
};

const requestInboxBadgeQuietStyle = {
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.08)",
  color: "#d4d4d4",
};

const primaryButtonStyle = {
  background: "var(--company-primary-color)",
  color: "var(--company-secondary-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "16px",
  padding: "14px 18px",
  fontSize: "14px",
  fontWeight: 800,
  cursor: "pointer",
};

const secondaryButtonStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#171717",
  color: "#fff",
  border: "1px solid #2a2a2a",
  borderRadius: "16px",
  padding: "14px 18px",
  fontSize: "14px",
  fontWeight: 700,
};

const bannerStyle = {
  background: "rgba(20,83,45,0.9)",
  border: "1px solid rgba(34,197,94,0.24)",
  color: "#ecfdf5",
  borderRadius: "18px",
  padding: "14px 16px",
  marginBottom: "24px",
  fontWeight: 700,
};

const successBannerStyle = {
  background: "rgba(20,83,45,0.9)",
  borderColor: "rgba(34,197,94,0.24)",
  color: "#ecfdf5",
};

const errorBannerStyle = {
  background: "rgba(127,29,29,0.9)",
  borderColor: "rgba(239,68,68,0.24)",
  color: "#fee2e2",
};

const panelStyle = {
  background: "rgba(15,15,15,0.96)",
  border: "1px solid #2a2a2a",
  borderRadius: "22px",
  padding: "24px",
  marginBottom: "24px",
};

const panelTitleStyle = {
  fontSize: "28px",
  color: "#fff",
};

const sectionTitleContainerStyle = {
  marginBottom: 0,
};

const panelActionHeaderStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "16px",
  alignItems: "center",
  marginBottom: "20px",
};

const editorGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "16px",
};

const stackStyle = {
  display: "grid",
  gap: "16px",
};

const listRowStyle = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  gap: "12px",
  alignItems: "start",
};

const resourceHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "start",
  gap: "16px",
  marginBottom: "16px",
  flexWrap: "wrap",
};

const resourceHeaderActionsStyle = {
  display: "flex",
  gap: "10px",
  alignItems: "center",
  flexWrap: "wrap",
};

const resourceMetaStyle = {
  display: "grid",
  gap: "8px",
};

const resourceBadgeStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "fit-content",
  background:
    "color-mix(in srgb, var(--company-warning-color) 12%, transparent)",
  color: "var(--company-warning-color)",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 18%, transparent)",
  borderRadius: "999px",
  padding: "6px 10px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const resourceHintStyle = {
  color: "#bdbdbd",
  fontSize: "14px",
  lineHeight: 1.6,
};

const anniversaryCardStyle = {
  background: "#101010",
  border: "1px solid #262626",
  borderRadius: "18px",
  padding: "16px",
};

const anniversaryGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
  gap: "14px",
};

const jobOpeningEditorGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
  gap: "14px",
  marginBottom: "14px",
};

const anniversaryActionRowStyle = {
  display: "flex",
  justifyContent: "flex-end",
  marginTop: "14px",
};

const fieldStyle = {
  display: "block",
};

const fieldHeaderStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "12px",
  marginBottom: "8px",
};

const fieldLabelStyle = {
  color: "#f5f5f5",
  fontWeight: 700,
  fontSize: "14px",
};

const inputStyle = {
  width: "100%",
  background: "#121212",
  color: "#fff",
  border: "1px solid #2c2c2c",
  borderRadius: "14px",
  padding: "13px 14px",
  fontSize: "15px",
  outline: "none",
  minHeight: "50px",
};

const selectStyle = {
  ...inputStyle,
  width: "auto",
  minHeight: "unset",
  padding: "12px 14px",
};

const actionGroupStyle = {
  display: "flex",
  flexWrap: "wrap",
  gap: "10px",
  justifyContent: "flex-end",
};

const inlineActionButtonStyle = {
  background: "transparent",
  color: "var(--company-warning-color)",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 28%, transparent)",
  borderRadius: "10px",
  padding: "6px 10px",
  fontSize: "12px",
  fontWeight: 700,
  cursor: "pointer",
};

const dangerButtonStyle = {
  background: "rgba(127,29,29,0.4)",
  color: "#fee2e2",
  border: "1px solid rgba(239,68,68,0.35)",
  borderRadius: "16px",
  padding: "14px 18px",
  fontSize: "14px",
  fontWeight: 800,
  cursor: "pointer",
};

const removeButtonStyle = {
  background: "transparent",
  color: "#fca5a5",
  border: "1px solid rgba(239,68,68,0.3)",
  borderRadius: "12px",
  padding: "12px 14px",
  fontWeight: 700,
  cursor: "pointer",
};

const panelNoteStyle = {
  marginTop: 0,
  marginBottom: "18px",
  color: "#bdbdbd",
  lineHeight: 1.7,
};

const emptyStateStyle = {
  background: "#111111",
  border: "1px dashed #3a3a3a",
  borderRadius: "18px",
  padding: "20px",
  color: "#bdbdbd",
};

const previewPanelStyle = {
  background: "#111111",
  border: "1px solid rgba(250,204,21,0.18)",
  borderRadius: "18px",
  padding: "18px",
  marginBottom: "18px",
};

const previewTitleStyle = {
  display: "block",
  color: "#fff",
  marginBottom: "12px",
};

const previewListStyle = {
  display: "grid",
  gap: "10px",
};

const previewItemStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  background: "#161616",
  border: "1px solid #262626",
  borderRadius: "12px",
  padding: "12px 14px",
  color: "#f3f4f6",
};

const previewEmptyStyle = {
  color: "#bdbdbd",
};

const fileUploadPanelStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "14px",
  alignItems: "center",
  background: "#111111",
  border: "1px solid #262626",
  borderRadius: "16px",
  padding: "16px",
};

const fileUploadTitleStyle = {
  color: "#fff",
  fontWeight: 700,
  marginBottom: "6px",
};

const fileUploadCopyStyle = {
  color: "#bdbdbd",
  lineHeight: 1.6,
  fontSize: "14px",
};

const fileUploadActionsStyle = {
  display: "flex",
  flexWrap: "wrap",
  gap: "10px",
  justifyContent: "flex-end",
  alignItems: "center",
};

const uploadButtonStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#171717",
  color: "var(--company-text-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "12px",
  padding: "12px 14px",
  fontWeight: 700,
  cursor: "pointer",
};

const hiddenFileInputStyle = {
  display: "none",
};

const resourceLinkStyle = {
  color: "var(--company-warning-color)",
  fontWeight: 700,
  textDecoration: "none",
};

const logViewerPillStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "fit-content",
  background: "rgba(250,204,21,0.14)",
  color: "#fde68a",
  border: "1px solid rgba(250,204,21,0.22)",
  borderRadius: "999px",
  padding: "10px 14px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const logSummaryPanelStyle = {
  display: "grid",
  gap: "14px",
  background: "#111111",
  border: "1px solid rgba(250,204,21,0.16)",
  borderRadius: "18px",
  padding: "18px",
  marginBottom: "18px",
};

const logSummaryGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
  gap: "12px",
};

const logSummaryCardStyle = {
  background: "#161616",
  border: "1px solid #262626",
  borderRadius: "14px",
  padding: "14px",
  textAlign: "center",
};

const logSummaryValueStyle = {
  color: "var(--company-warning-color)",
  fontSize: "28px",
  fontWeight: 800,
  lineHeight: 1,
};

const logSummaryLabelStyle = {
  marginTop: "8px",
  color: "#f5f5f5",
  fontSize: "12px",
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const logSummaryCopyStyle = {
  color: "#d4d4d4",
  fontSize: "14px",
  lineHeight: 1.7,
};

const collapsedLogStateStyle = {
  background: "#111111",
  border: "1px dashed rgba(250,204,21,0.24)",
  borderRadius: "18px",
  padding: "20px",
  color: "#d4d4d4",
  lineHeight: 1.7,
};

const logListStyle = {
  display: "grid",
  gap: "14px",
};

const logItemStyle = {
  background: "#101010",
  border: "1px solid #262626",
  borderRadius: "18px",
  padding: "16px",
};

const logItemHeaderStyle = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  flexWrap: "wrap",
};

const logItemTopRowStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: "12px",
  flexWrap: "wrap",
};

const logCategoryBadgeStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "fit-content",
  background: "rgba(220,38,38,0.14)",
  color: "#fca5a5",
  border: "1px solid rgba(220,38,38,0.24)",
  borderRadius: "999px",
  padding: "6px 10px",
  fontSize: "11px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const logActionStyle = {
  color: "#fff",
  fontSize: "16px",
  lineHeight: 1.6,
};

const logMetaStyle = {
  marginTop: "10px",
  color: "#fde68a",
  fontSize: "14px",
  fontWeight: 700,
};

const logEntryToggleButtonStyle = {
  background: "transparent",
  color: "var(--company-warning-color)",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 28%, transparent)",
  borderRadius: "12px",
  padding: "10px 12px",
  fontSize: "12px",
  fontWeight: 700,
  cursor: "pointer",
};

const logDetailsStyle = {
  marginTop: "8px",
  color: "#cfcfcf",
  lineHeight: 1.6,
  fontSize: "14px",
};

const logFooterActionsStyle = {
  display: "flex",
  flexWrap: "wrap",
  gap: "10px",
  justifyContent: "flex-end",
  marginTop: "18px",
};

const logErrorStateStyle = {
  borderColor: "rgba(239,68,68,0.24)",
  color: "#fee2e2",
};
