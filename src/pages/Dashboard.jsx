import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import FormModal from "../components/FormModal";
import FormRenderer from "../components/FormRenderer";
import SectionTitle from "../components/SectionTitle";
import { buildApiUrl } from "../services/apiConfig";

const departmentQuickLinks = [
  {
    label: "Safety",
    department: "Safety",
  },
  {
    label: "Human Resources",
    department: "Human Resources",
  },
  {
    label: "Production",
    department: "Production",
  },
  {
    label: "Maintenance",
    department: "Maintenance",
  },
  {
    label: "Quality",
    department: "Quality",
  },
  {
    label: "Engineering",
    department: "Engineering",
  },
  {
    label: "Management",
    department: "Management",
  },
];

function buildJobApplicationDefinition(jobOpening) {
  const today = new Date().toISOString().slice(0, 10);
  const openingTitle = jobOpening?.title || "Open Position";
  const openingDepartment = jobOpening?.department || "Department TBD";
  const openingLocation = jobOpening?.location || "";
  const openingShift = jobOpening?.shift || "";

  return {
    id: `job-opening-application-${jobOpening?.id || "general"}`,
    title: "Job Opening Application",
    description: `Apply for ${openingTitle} in ${openingDepartment}. Submit your information directly to management for review.`,
    sections: [
      {
        id: "job-opening-application-info",
        title: "Application Details",
        description: [openingDepartment, openingLocation, openingShift]
          .filter(Boolean)
          .join(" / "),
        fields: [
          {
            name: "applicationDate",
            label: "Application Date",
            type: "date",
            required: true,
            defaultValue: today,
          },
          {
            name: "employeeName",
            label: "Name",
            type: "text",
            required: true,
            placeholder: "Enter your full name",
          },
          {
            name: "currentPosition",
            label: "Current Position",
            type: "text",
            required: true,
            placeholder: "Enter your current role",
          },
          {
            name: "department",
            label: "Current Department",
            type: "text",
            required: true,
            placeholder: "Enter your current department",
          },
        ],
      },
      {
        id: "job-opening-application-fit",
        title: "Why You Are A Good Fit",
        description:
          "Share why you want the role and what experience or strengths you would bring to it.",
        fields: [
          {
            name: "fitReason",
            label: "Why do you believe you are a good fit for this position?",
            type: "textarea",
            required: true,
            rows: 5,
            fullWidth: true,
            placeholder:
              "Describe your experience, interest in the role, and why you would be a strong fit.",
          },
          {
            name: "additionalNotes",
            label: "Additional Notes",
            type: "textarea",
            rows: 4,
            fullWidth: true,
            placeholder:
              "Optional notes for management, such as schedule preferences or relevant experience.",
          },
        ],
      },
    ],
    buildPayload(formData) {
      return {
        ...formData,
        openingTitle,
        openingDepartment,
        openingLocation,
        openingShift,
      };
    },
  };
}

export default function Dashboard() {
  const [dashboardData, setDashboardData] = useState(null);
  const [activeJobOpening, setActiveJobOpening] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    fetch(buildApiUrl("/api/dashboard"))
      .then((res) => res.json())
      .then((data) => setDashboardData(data))
      .catch((err) => console.error("Dashboard fetch failed:", err));
  }, []);

  useEffect(() => {
    if (!successMessage) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setSuccessMessage("");
    }, 5000);

    return () => window.clearTimeout(timeoutId);
  }, [successMessage]);

  const activeApplicationDefinition = useMemo(() => {
    return activeJobOpening ? buildJobApplicationDefinition(activeJobOpening) : null;
  }, [activeJobOpening]);

  if (!dashboardData) {
    return <h2 style={{ color: "var(--company-text-color)" }}>Loading dashboard...</h2>;
  }

  const announcementItems = dashboardData.announcements ?? [];
  const currentJobOpeningItems = dashboardData.currentJobOpenings ?? [];
  const employeeResourceItems = dashboardData.employeeResources ?? [];
  const workAnniversaryItems = dashboardData.workAnniversaries ?? [];
  const emergencyContactItems = dashboardData.emergencyContacts ?? [];
  const daysWithoutIncident = dashboardData.daysWithoutIncident || "--";
  const lastSafetyMeeting =
    dashboardData.lastSafetyMeeting || "No safety meeting has been posted.";
  const nextSafetyMeeting =
    dashboardData.nextSafetyMeeting || "No next safety meeting has been scheduled.";
  const currentSafetyAlert =
    dashboardData.currentSafetyAlert || "No active safety alert posted.";

  function handleOpenApplication(jobOpening) {
    setActiveJobOpening(jobOpening);
  }

  function handleCloseApplication() {
    setActiveJobOpening(null);
  }

  function handleApplicationSuccess(message) {
    setActiveJobOpening(null);
    setSuccessMessage(
      message ||
        "Your job opening application was submitted successfully.",
    );
  }

  return (
    <>
      {successMessage ? (
        <section style={successBannerStyle}>{successMessage}</section>
      ) : null}

      <SectionCard title="-Company Announcements-">
        {announcementItems.length ? (
          announcementItems.map((item, index) => (
            <div key={`announcement-${index}`} style={rowStyle}>
              <span style={announcementDotStyle} />
              <span>{item}</span>
            </div>
          ))
        ) : (
          <div style={emptyPanelStateStyle}>
            No company announcements are posted right now.
          </div>
        )}
      </SectionCard>

      <SectionCard title="-Current Job Openings-">
        {currentJobOpeningItems.length ? (
          <div style={jobOpeningGridStyle}>
            {currentJobOpeningItems.map((item, index) => (
              <article
                key={item.id || `job-opening-${index}`}
                style={jobOpeningCardStyle}
              >
                <div style={jobOpeningHeaderStyle}>
                  <h3 style={jobOpeningTitleStyle}>
                    {item.title || "Open Position"}
                  </h3>

                  <span style={jobOpeningDepartmentBadgeStyle}>
                    {item.department || "Department TBD"}
                  </span>
                </div>

                {(item.location || item.shift) ? (
                  <div style={jobOpeningMetaStyle}>
                    {[item.location, item.shift].filter(Boolean).join(" / ")}
                  </div>
                ) : null}

                <p style={jobOpeningSummaryStyle}>
                  {item.summary ||
                    "Management has posted an internal opening. Contact leadership for more information."}
                </p>

                {item.applyInstructions ? (
                  <div style={jobOpeningApplyStyle}>
                    Apply: {item.applyInstructions}
                  </div>
                ) : null}

                <div style={jobOpeningFooterStyle}>
                  <button
                    type="button"
                    style={jobOpeningApplyButtonStyle}
                    onClick={() => handleOpenApplication(item)}
                  >
                    Apply
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div style={emptyPanelStateStyle}>
            No internal job openings are posted right now.
          </div>
        )}
      </SectionCard>

      <section style={twoColumnGridStyle}>
        <SectionCard title="-Safety Snapshot-">
          <div style={snapshotPanelContentStyle}>
            <div style={snapshotValueStyle}>{daysWithoutIncident}</div>

            <p style={supportingCopyStyle}>Days without lost-time incident</p>

            <div style={snapshotDetailStyle}>
              Last safety meeting: {lastSafetyMeeting}
            </div>

            <div style={snapshotHighlightDetailStyle}>
              Next safety meeting: {nextSafetyMeeting}
            </div>

            <div style={snapshotAlertDetailStyle}>
              Current alert: {currentSafetyAlert}
            </div>
          </div>
        </SectionCard>

        <SectionCard title="-Work Anniversaries-">
          {workAnniversaryItems.length ? (
            workAnniversaryItems.map((item, index) => (
              <div key={`anniversary-${index}`} style={splitRowStyle}>
                <span>{item.name}</span>
                <strong style={{ color: "var(--company-warning-color)" }}>
                  {item.years}
                </strong>
              </div>
            ))
          ) : (
            <div style={emptyPanelStateStyle}>
              No work anniversaries are scheduled for today.
            </div>
          )}
        </SectionCard>
      </section>

      <SectionCard title="-Department Quick Access-">
        {departmentQuickLinks.length ? (
          <div style={departmentGridStyle}>
            {departmentQuickLinks.map((item) => (
              <Link
                key={item.department}
                to={`/documents?department=${encodeURIComponent(item.department)}`}
                data-ui-button="true"
                style={departmentButtonStyle}
              >
                {item.label}
              </Link>
            ))}
          </div>
        ) : (
          <div style={emptyPanelStateStyle}>
            No department quick links have been configured yet.
          </div>
        )}
      </SectionCard>

      <section style={bottomGridStyle}>
        <SectionCard title="-Employee Resources-">
          {employeeResourceItems.length ? (
            employeeResourceItems.map((item, index) => {
              const resourceLabel = item.text || item.fileName || "Resource";
              const hasAction = item.type === "link" || item.type === "file";

              return (
                <div key={item.id || `resource-${index}`} style={resourceRowStyle}>
                  <div style={resourceBodyStyle}>
                    <span style={announcementDotStyle} />
                    <div>
                      <div style={{ color: "#f5f5f5" }}>{resourceLabel}</div>
                      <div style={resourceTypeStyle}>
                        {item.type === "file"
                          ? "Document"
                          : item.type === "link"
                            ? "Link"
                            : "Text"}
                      </div>
                    </div>
                  </div>

                  {hasAction && item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      style={resourceActionStyle}
                    >
                      {item.type === "file" ? "Open File" : "Open Link"}
                    </a>
                  ) : null}
                </div>
              );
            })
          ) : (
            <div style={emptyPanelStateStyle}>
              No employee resources have been published yet.
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="-Emergency Contacts-"
          titleColor="var(--company-accent-color)"
        >
          {emergencyContactItems.length ? (
            emergencyContactItems.map((item, index) => (
              <div key={`${item.label}-${index}`} style={splitRowStyle}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))
          ) : (
            <div style={emptyPanelStateStyle}>
              No emergency contacts have been added yet.
            </div>
          )}
        </SectionCard>
      </section>

      <FormModal
        isOpen={Boolean(activeApplicationDefinition)}
        title={activeApplicationDefinition?.title}
        description={activeApplicationDefinition?.description}
        onClose={handleCloseApplication}
      >
        {activeApplicationDefinition ? (
          <FormRenderer
            key={activeApplicationDefinition.id}
            definition={activeApplicationDefinition}
            onCancel={handleCloseApplication}
            onSuccess={handleApplicationSuccess}
          />
        ) : null}
      </FormModal>
    </>
  );
}

function SectionCard({
  title,
  titleColor = "var(--company-text-color)",
  children,
}) {
  return (
    <section style={cardStyle}>
      <div style={accentBarStyle} />

      <div style={cardContentStyle}>
        <SectionTitle
          title={title}
          titleColor={titleColor}
          as="h2"
          titleStyle={sectionTitleStyle}
          containerStyle={sectionTitleWrapStyle}
        />
        {children}
      </div>
    </section>
  );
}

const cardStyle = {
  background: "var(--company-panel-color)",
  border: "1px solid #2a2a2a",
  borderRadius: "18px",
  overflow: "hidden",
  marginTop: "24px",
  boxShadow: "0 18px 36px rgba(0, 0, 0, 0.18)",
};

const successBannerStyle = {
  background: "rgba(20,83,45,0.9)",
  border: "1px solid rgba(34,197,94,0.24)",
  color: "#ecfdf5",
  borderRadius: "18px",
  padding: "14px 16px",
  marginBottom: "24px",
  fontWeight: 700,
};

const accentBarStyle = {
  height: "4px",
  width: "100%",
  background:
    "linear-gradient(90deg, var(--company-accent-color), var(--company-warning-color))",
};

const cardContentStyle = {
  padding: "24px",
};

const sectionTitleStyle = {
  marginTop: 0,
  color: "var(--company-text-color)",
};

const sectionTitleWrapStyle = {
  marginBottom: "20px",
};

const twoColumnGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
  gap: "16px",
};

const bottomGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
  gap: "16px",
  marginBottom: "24px",
};

const departmentGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
  gap: "12px",
};

const departmentButtonStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#1a1a1a",
  color: "var(--company-text-color)",
  border: "1px solid #2a2a2a",
  borderRadius: "12px",
  padding: "16px",
  cursor: "pointer",
  textDecoration: "none",
  fontWeight: 700,
  textAlign: "center",
};

const snapshotValueStyle = {
  fontSize: "56px",
  fontWeight: 900,
  color: "var(--company-warning-color)",
  lineHeight: 1,
};

const snapshotPanelContentStyle = {
  display: "grid",
  justifyItems: "center",
  textAlign: "center",
};

const supportingCopyStyle = {
  color: "#ccc",
  marginTop: "10px",
  marginBottom: 0,
};

const snapshotDetailStyle = {
  marginTop: "18px",
  color: "#aaa",
};

const snapshotHighlightDetailStyle = {
  marginTop: "8px",
  color: "var(--company-warning-color)",
};

const snapshotAlertDetailStyle = {
  marginTop: "8px",
  color: "var(--company-accent-color)",
};

const rowStyle = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "14px 0",
  borderTop: "1px solid #2a2a2a",
  color: "#ddd",
};

const splitRowStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "12px",
  padding: "12px 0",
  borderTop: "1px solid #2a2a2a",
};

const announcementDotStyle = {
  width: "8px",
  height: "8px",
  borderRadius: "999px",
  background: "var(--company-warning-color)",
  flexShrink: 0,
};

const resourceRowStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "14px",
  padding: "14px 0",
  borderTop: "1px solid #2a2a2a",
};

const resourceBodyStyle = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  minWidth: 0,
};

const resourceTypeStyle = {
  marginTop: "4px",
  color: "#a3a3a3",
  fontSize: "12px",
  textTransform: "uppercase",
  letterSpacing: "0.08em",
};

const resourceActionStyle = {
  color: "var(--company-warning-color)",
  fontWeight: 700,
  textDecoration: "none",
  whiteSpace: "nowrap",
};

const jobOpeningGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "14px",
};

const jobOpeningCardStyle = {
  background: "#121212",
  border: "1px solid #2a2a2a",
  borderRadius: "16px",
  padding: "18px",
  display: "grid",
  gap: "12px",
};

const jobOpeningHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: "12px",
  flexWrap: "wrap",
};

const jobOpeningTitleStyle = {
  margin: 0,
  color: "var(--company-text-color)",
  fontSize: "20px",
  lineHeight: 1.3,
};

const jobOpeningDepartmentBadgeStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "rgba(220,38,38,0.16)",
  border: "1px solid rgba(220,38,38,0.24)",
  borderRadius: "999px",
  padding: "7px 12px",
  color: "#fca5a5",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const jobOpeningMetaStyle = {
  color: "#d4d4d4",
  fontSize: "13px",
  fontWeight: 700,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
};

const jobOpeningSummaryStyle = {
  margin: 0,
  color: "#e5e7eb",
  lineHeight: 1.7,
};

const jobOpeningApplyStyle = {
  color: "var(--company-warning-color)",
  fontSize: "14px",
  fontWeight: 700,
  lineHeight: 1.6,
};

const jobOpeningFooterStyle = {
  display: "flex",
  justifyContent: "flex-end",
  marginTop: "4px",
};

const jobOpeningApplyButtonStyle = {
  background: "var(--company-primary-color)",
  color: "var(--company-secondary-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "12px",
  padding: "10px 16px",
  fontSize: "14px",
  fontWeight: 800,
  cursor: "pointer",
};

const emptyPanelStateStyle = {
  padding: "18px 0 6px",
  color: "#bdbdbd",
  textAlign: "center",
};
