import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import RequestCard from "../components/RequestCard";
import RequestDetailsModal from "../components/RequestDetailsModal";
import SectionTitle from "../components/SectionTitle";
import { useAdminSession } from "../context/adminSessionContext";
import {
  acknowledgeSubmission,
  fetchSubmissions,
  updateSubmissionStatus,
} from "../services/formsApi";

const FORM_TYPE_FILTER_OPTIONS = [
  "Time Off Request",
  "Maintenance Request",
  "Safety Concern / Near Miss",
  "Incident Report",
  "Employee Injury Report",
  "Incident Investigation",
  "Message To Management",
  "Job Opening Application",
];

const STATUS_FILTER_OPTIONS = ["New", "In Review", "Completed", "Rejected"];
const STATUS_PRIORITY = {
  New: 0,
  "In Review": 1,
  Completed: 2,
  Rejected: 3,
};

function isImageDataUrl(value) {
  return typeof value === "string" && /^data:image\/[a-z0-9.+-]+;base64,/i.test(value);
}

function flattenSearchValues(value) {
  if (Array.isArray(value)) {
    return value.flatMap((item) => flattenSearchValues(item));
  }

  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, nestedValue]) => [
      key,
      ...flattenSearchValues(nestedValue),
    ]);
  }

  if (value === null || value === undefined) {
    return [];
  }

  if (isImageDataUrl(value)) {
    return [];
  }

  return [String(value)];
}

function buildSubmissionSearchText(submission) {
  return [
    submission.id,
    submission.formType,
    submission.employeeName,
    submission.department,
    submission.status,
    submission.previewText,
    submission.updatedBy,
    submission.completedBy,
    submission.completedAt,
    submission.acknowledged ? "acknowledged" : "not acknowledged",
    ...flattenSearchValues(submission.data),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function matchesSearch(submission, query) {
  const normalizedTerms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (!normalizedTerms.length) {
    return true;
  }

  const searchText = buildSubmissionSearchText(submission);
  return normalizedTerms.every((term) => searchText.includes(term));
}

function sortRequests(submissions) {
  return [...submissions].sort((leftRequest, rightRequest) => {
    if (
      leftRequest.status === "New" &&
      rightRequest.status === "New" &&
      leftRequest.acknowledged !== rightRequest.acknowledged
    ) {
      return leftRequest.acknowledged ? 1 : -1;
    }

    const leftPriority = STATUS_PRIORITY[leftRequest.status] ?? 99;
    const rightPriority = STATUS_PRIORITY[rightRequest.status] ?? 99;

    if (leftPriority !== rightPriority) {
      return leftPriority - rightPriority;
    }

    return (
      new Date(rightRequest.submittedAt || 0).getTime() -
      new Date(leftRequest.submittedAt || 0).getTime()
    );
  });
}

function createSummaryCards(submissions) {
  const counts = {
    New: 0,
    "In Review": 0,
    Completed: 0,
    Rejected: 0,
  };

  submissions.forEach((submission) => {
    if (counts[submission.status] !== undefined) {
      counts[submission.status] += 1;
    }
  });

  return [
    { label: "New", value: counts.New, accent: "var(--company-warning-color)" },
    { label: "In Review", value: counts["In Review"], accent: "#f97316" },
    { label: "Completed", value: counts.Completed, accent: "#22c55e" },
    { label: "Rejected", value: counts.Rejected, accent: "#9ca3af" },
    { label: "Total", value: submissions.length, accent: "var(--company-accent-color)" },
  ];
}

export default function AdminInbox() {
  const { adminName, signOut } = useAdminSession();
  const [allSubmissions, setAllSubmissions] = useState([]);
  const [searchQueryDraft, setSearchQueryDraft] = useState("");
  const [statusFilterDraft, setStatusFilterDraft] = useState("");
  const [formTypeFilterDraft, setFormTypeFilterDraft] = useState("");
  const [appliedSearchFilters, setAppliedSearchFilters] = useState({
    searchQuery: "",
    statusFilter: "",
    formTypeFilter: "",
  });
  const [hideCompleted, setHideCompleted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [flashMessage, setFlashMessage] = useState(null);
  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [detailRefreshToken, setDetailRefreshToken] = useState(0);
  const [busyActionMap, setBusyActionMap] = useState({});

  const openRequestDetails = useCallback((requestId) => {
    setSelectedRequestId((currentRequestId) => {
      if (currentRequestId === requestId) {
        setDetailRefreshToken((currentValue) => currentValue + 1);
      }

      return requestId;
    });
  }, []);

  const applySubmissionsResponse = useCallback((response) => {
    setAllSubmissions(Array.isArray(response?.items) ? response.items : []);
  }, []);

  const loadSubmissions = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await fetchSubmissions();
      applySubmissionsResponse(response);
    } catch (error) {
      setErrorMessage(
        error.message || "Unable to load request inbox information.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [applySubmissionsResponse]);

  useEffect(() => {
    let isCancelled = false;

    fetchSubmissions()
      .then((response) => {
        if (!isCancelled) {
          applySubmissionsResponse(response);
        }
      })
      .catch((error) => {
        if (!isCancelled) {
          setErrorMessage(
            error.message || "Unable to load request inbox information.",
          );
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [applySubmissionsResponse]);

  useEffect(() => {
    if (!flashMessage) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setFlashMessage(null);
    }, 4500);

    return () => window.clearTimeout(timeoutId);
  }, [flashMessage]);

  async function runSubmissionAction(
    submissionId,
    actionKey,
    actionCallback,
    fallbackErrorMessage,
  ) {
    setBusyActionMap((currentState) => ({
      ...currentState,
      [submissionId]: actionKey,
    }));

    try {
      const response = await actionCallback();
      await loadSubmissions();
      setDetailRefreshToken((currentValue) => currentValue + 1);
      setFlashMessage({
        type: "success",
        text: response.message || "Request updated successfully.",
      });
      return true;
    } catch (error) {
      setFlashMessage({
        type: "error",
        text: error.message || fallbackErrorMessage,
      });
      return false;
    } finally {
      setBusyActionMap((currentState) => {
        const nextState = { ...currentState };
        delete nextState[submissionId];
        return nextState;
      });
    }
  }

  function handleAcknowledge(submissionId) {
    return runSubmissionAction(
      submissionId,
      "acknowledge",
      () => acknowledgeSubmission(submissionId),
      "Unable to acknowledge the request right now.",
    );
  }

  function handleStatusUpdate(submissionId, status) {
    return runSubmissionAction(
      submissionId,
      `status-${status}`,
      () => updateSubmissionStatus(submissionId, status),
      "Unable to update the request status right now.",
    );
  }

  async function handleSubmissionUpdated(updatedSubmission, message) {
    await loadSubmissions();
    setDetailRefreshToken((currentValue) => currentValue + 1);
    setFlashMessage({
      type: "success",
      text:
        message ||
        `Submission #${updatedSubmission?.id ?? selectedRequestId} was updated successfully.`,
    });
  }

  const summaryCards = useMemo(
    () => createSummaryCards(allSubmissions),
    [allSubmissions],
  );

  const formTypeOptions = useMemo(() => {
    const dynamicTypes = allSubmissions
      .map((submission) => submission.formType)
      .filter(Boolean);

    return Array.from(new Set([...FORM_TYPE_FILTER_OPTIONS, ...dynamicTypes]));
  }, [allSubmissions]);

  const filterCriteria = appliedSearchFilters;
  const matchingSubmissions = useMemo(() => {
    return allSubmissions.filter((submission) => {
      if (
        filterCriteria.statusFilter &&
        submission.status !== filterCriteria.statusFilter
      ) {
        return false;
      }

      if (
        filterCriteria.formTypeFilter &&
        submission.formType !== filterCriteria.formTypeFilter
      ) {
        return false;
      }

      if (!matchesSearch(submission, filterCriteria.searchQuery)) {
        return false;
      }

      return true;
    });
  }, [allSubmissions, filterCriteria]);

  const hiddenCompletedCount = useMemo(() => {
    return matchingSubmissions.filter(
      (submission) => submission.status === "Completed",
    ).length;
  }, [matchingSubmissions]);

  const filteredSubmissions = useMemo(() => {
    const visibleSubmissions = hideCompleted
      ? matchingSubmissions.filter((submission) => submission.status !== "Completed")
      : matchingSubmissions;

    return sortRequests(visibleSubmissions);
  }, [hideCompleted, matchingSubmissions]);

  const newRequestsCount = summaryCards.find((card) => card.label === "New")?.value ?? 0;
  const urgentRequestsCount = allSubmissions.filter(
    (submission) => submission.status === "New" && !submission.acknowledged,
  ).length;

  function handleSearchSubmit(event) {
    event.preventDefault();

    const nextFilters = {
      searchQuery: searchQueryDraft,
      statusFilter: statusFilterDraft,
      formTypeFilter: formTypeFilterDraft,
    };

    setAppliedSearchFilters(nextFilters);

    const matches = sortRequests(
      allSubmissions.filter((submission) => {
        if (nextFilters.statusFilter && submission.status !== nextFilters.statusFilter) {
          return false;
        }

        if (
          nextFilters.formTypeFilter &&
          submission.formType !== nextFilters.formTypeFilter
        ) {
          return false;
        }

        if (!matchesSearch(submission, nextFilters.searchQuery)) {
          return false;
        }

        return true;
      }),
    );

    const hasSearchCriteria = Object.values(nextFilters).some((value) => value.trim());

    if (!hasSearchCriteria) {
      setFlashMessage(null);
      return;
    }

    if (!matches.length) {
      setFlashMessage({
        type: "error",
        text: "No saved submissions match the current search criteria.",
      });
      return;
    }

    openRequestDetails(matches[0].id);
    setFlashMessage({
      type: "success",
      text:
        matches.length === 1
          ? `Opened submission #${matches[0].id}.`
          : `Found ${matches.length} matching submissions and opened submission #${matches[0].id}.`,
    });
  }

  function handleClearSearch() {
    setSearchQueryDraft("");
    setStatusFilterDraft("");
    setFormTypeFilterDraft("");
    setAppliedSearchFilters({
      searchQuery: "",
      statusFilter: "",
      formTypeFilter: "",
    });
    setFlashMessage(null);
  }

  return (
    <>
      <section style={heroStyle}>
        <div>
          <p style={eyebrowStyle}>Admin Inbox</p>
          <h2 style={heroTitleStyle}>Clean request handling for management</h2>
          <p style={heroCopyStyle}>
            Review every submitted form in one place, see what is new, acknowledge
            it quickly, open the record, edit saved fields, and close requests
            out without digging through multiple panels.
          </p>

          <p style={heroMetaStyle}>Signed in as {adminName}</p>
        </div>

        <div style={heroActionWrapStyle}>
          <Link to="/admin" data-ui-button="true" style={secondaryButtonStyle}>
            Back To Admin
          </Link>

          <button type="button" style={primaryButtonStyle} onClick={loadSubmissions}>
            Refresh Inbox
          </button>

          <button type="button" style={secondaryButtonStyle} onClick={signOut}>
            Sign Out
          </button>
        </div>
      </section>

      {flashMessage ? (
        <section
          style={{
            ...bannerStyle,
            ...(flashMessage.type === "error" ? errorBannerStyle : {}),
          }}
        >
          {flashMessage.text}
        </section>
      ) : null}

      {errorMessage ? (
        <section style={{ ...bannerStyle, ...errorBannerStyle }}>
          {errorMessage}
        </section>
      ) : null}

      <section style={panelStyle}>
        <SectionTitle
          eyebrow="Request Overview"
          title="What needs attention right now"
          as="h3"
          titleStyle={sectionTitleLargeStyle}
          descriptionStyle={sectionDescriptionStyle}
          description={
            urgentRequestsCount
              ? `${urgentRequestsCount} new request${urgentRequestsCount === 1 ? "" : "s"} still need acknowledgement.`
              : "No new requests are waiting for acknowledgement right now."
          }
        />

        <div style={summaryGridStyle}>
          {summaryCards.map((card) => (
            <article
              key={card.label}
              style={{
                ...summaryCardStyle,
                borderTop: `4px solid ${card.accent}`,
              }}
            >
              <div style={{ ...summaryValueStyle, color: card.accent }}>
                {card.value}
              </div>
              <div style={summaryLabelStyle}>{card.label}</div>
            </article>
          ))}
        </div>
      </section>

      <section style={panelStyle}>
        <SectionTitle
          eyebrow="Submission Search"
          title="Find saved forms fast"
          as="h3"
          titleStyle={sectionTitleLargeStyle}
          descriptionStyle={sectionDescriptionStyle}
          description="Enter the search criteria, press Search, and the matching saved submission will open in the request details view."
        />

        <form style={controlsGridStyle} onSubmit={handleSearchSubmit}>
          <label style={{ ...fieldStyle, gridColumn: "1 / -1" }}>
            <span style={fieldLabelStyle}>Search</span>
            <input
              type="text"
              value={searchQueryDraft}
              onChange={(event) => setSearchQueryDraft(event.target.value)}
              style={inputStyle}
              placeholder="Search employee, department, request type, message, description, or any saved field"
            />
          </label>

          <label style={fieldStyle}>
            <span style={fieldLabelStyle}>Status Filter</span>
            <select
              value={statusFilterDraft}
              onChange={(event) => setStatusFilterDraft(event.target.value)}
              style={inputStyle}
            >
              <option value="">All Statuses</option>
              {STATUS_FILTER_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>

          <label style={fieldStyle}>
            <span style={fieldLabelStyle}>Form Type Filter</span>
            <select
              value={formTypeFilterDraft}
              onChange={(event) => setFormTypeFilterDraft(event.target.value)}
              style={inputStyle}
            >
              <option value="">All Types</option>
              {formTypeOptions.map((formType) => (
                <option key={formType} value={formType}>
                  {formType}
                </option>
              ))}
            </select>
          </label>

          <div style={controlSummaryStyle}>
            Showing {filteredSubmissions.length} of {allSubmissions.length} saved
            request{allSubmissions.length === 1 ? "" : "s"}.
          </div>

          <div style={controlActionWrapStyle}>
            <button
              type="submit"
              style={primaryButtonStyle}
            >
              Search
            </button>

            <button
              type="button"
              style={secondaryButtonStyle}
              onClick={handleClearSearch}
            >
              Clear Search
            </button>
          </div>
        </form>
      </section>

      <section style={panelStyle}>
        <div style={queueHeaderStyle}>
          <SectionTitle
            eyebrow="Request Queue"
            title="Open, acknowledge, edit, and close requests"
            as="h3"
            titleStyle={sectionTitleLargeStyle}
            descriptionStyle={sectionDescriptionStyle}
            description={
              newRequestsCount
                ? "New requests are highlighted in yellow, and quick actions are available on every card."
                : "Everything currently saved on the server is listed here."
            }
          />

          <label style={toggleCardStyle}>
            <input
              type="checkbox"
              checked={hideCompleted}
              onChange={(event) => setHideCompleted(event.target.checked)}
              style={toggleInputStyle}
            />

            <span style={toggleCopyWrapStyle}>
              <span style={toggleTitleStyle}>Hide Completed</span>
              <span style={toggleHelpStyle}>
                Completed requests stay saved and searchable, but disappear from
                the queue while this is checked.
              </span>
            </span>
          </label>
        </div>

        {hideCompleted && hiddenCompletedCount ? (
          <div style={hiddenSummaryStyle}>
            {hiddenCompletedCount} completed request
            {hiddenCompletedCount === 1 ? "" : "s"} currently hidden from view.
            Uncheck <strong>Hide Completed</strong> to show them again.
          </div>
        ) : null}

        {isLoading ? (
          <div style={emptyStateStyle}>Loading request inbox...</div>
        ) : filteredSubmissions.length ? (
          <div style={requestGridStyle}>
            {filteredSubmissions.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                onOpen={() => openRequestDetails(request.id)}
                onAcknowledge={() => handleAcknowledge(request.id)}
                onMarkInReview={() => handleStatusUpdate(request.id, "In Review")}
                onComplete={() => handleStatusUpdate(request.id, "Completed")}
                busyAction={busyActionMap[request.id] || ""}
              />
            ))}
          </div>
        ) : (
          <div style={emptyStateStyle}>
            {hideCompleted && hiddenCompletedCount
              ? "Only completed requests match the current search, and they are hidden right now."
              : "No saved requests match the current search and filter settings."}
          </div>
        )}
      </section>

      <RequestDetailsModal
        requestId={selectedRequestId}
        isOpen={Boolean(selectedRequestId)}
        refreshToken={detailRefreshToken}
        onClose={() => setSelectedRequestId(null)}
        onSubmissionUpdated={handleSubmissionUpdated}
      />
    </>
  );
}

const heroStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: "20px",
  alignItems: "center",
  background:
    "linear-gradient(135deg, rgba(127,29,29,0.76), rgba(15,15,15,0.97) 60%, rgba(250,204,21,0.12))",
  border: "1px solid rgba(250,204,21,0.18)",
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
  color: "#fff",
  fontSize: "clamp(30px, 4vw, 42px)",
  lineHeight: 1.08,
};

const heroCopyStyle = {
  margin: 0,
  color: "#e5e7eb",
  lineHeight: 1.7,
  fontSize: "16px",
  maxWidth: "700px",
};

const heroMetaStyle = {
  margin: "14px 0 0",
  color: "#fde68a",
  fontSize: "14px",
  fontWeight: 700,
};

const heroActionWrapStyle = {
  display: "flex",
  gap: "12px",
  flexWrap: "wrap",
  justifySelf: "start",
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
  background: "#171717",
  color: "#fff",
  border: "1px solid #2a2a2a",
  borderRadius: "16px",
  padding: "14px 18px",
  fontSize: "14px",
  fontWeight: 700,
  cursor: "pointer",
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

const queueHeaderStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: "16px",
  alignItems: "start",
};

const sectionTitleLargeStyle = {
  color: "#fff",
  fontSize: "30px",
};

const sectionDescriptionStyle = {
  maxWidth: "760px",
};

const summaryGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
  gap: "14px",
};

const summaryCardStyle = {
  background: "rgba(18,18,18,0.98)",
  border: "1px solid #2a2a2a",
  borderRadius: "18px",
  padding: "18px",
  textAlign: "center",
};

const summaryValueStyle = {
  fontSize: "36px",
  fontWeight: 900,
  lineHeight: 1,
};

const summaryLabelStyle = {
  marginTop: "10px",
  color: "#f3f4f6",
  fontSize: "13px",
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.08em",
};

const controlsGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "16px",
  alignItems: "end",
};

const fieldStyle = {
  display: "grid",
  gap: "8px",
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

const controlSummaryStyle = {
  color: "#fde68a",
  lineHeight: 1.7,
  fontWeight: 700,
};

const controlActionWrapStyle = {
  display: "flex",
  justifyContent: "flex-end",
  gap: "12px",
  flexWrap: "wrap",
};

const toggleCardStyle = {
  display: "flex",
  alignItems: "flex-start",
  gap: "12px",
  background: "#111111",
  border: "1px solid rgba(250,204,21,0.18)",
  borderRadius: "18px",
  padding: "16px",
};

const toggleInputStyle = {
  marginTop: "3px",
  accentColor: "var(--company-accent-color)",
};

const toggleCopyWrapStyle = {
  display: "grid",
  gap: "4px",
};

const toggleTitleStyle = {
  color: "#fff",
  fontSize: "14px",
  fontWeight: 800,
};

const toggleHelpStyle = {
  color: "#d4d4d4",
  fontSize: "13px",
  lineHeight: 1.6,
};

const hiddenSummaryStyle = {
  marginBottom: "18px",
  background: "rgba(250,204,21,0.08)",
  border: "1px solid rgba(250,204,21,0.18)",
  color: "#fde68a",
  borderRadius: "16px",
  padding: "14px 16px",
  lineHeight: 1.7,
};

const requestGridStyle = {
  display: "grid",
  gap: "16px",
};

const emptyStateStyle = {
  background: "#111111",
  border: "1px dashed #3a3a3a",
  borderRadius: "18px",
  padding: "20px",
  color: "#bdbdbd",
  textAlign: "center",
};
