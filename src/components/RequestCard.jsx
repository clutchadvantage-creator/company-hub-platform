function formatSubmissionDate(submittedAt) {
  if (!submittedAt) {
    return "Not available";
  }

  const parsedDate = new Date(submittedAt);

  if (Number.isNaN(parsedDate.getTime())) {
    return submittedAt;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsedDate);
}

function getStatusTheme(status) {
  if (status === "Completed") {
    return {
      border: "rgba(34,197,94,0.45)",
      background: "rgba(20,83,45,0.24)",
      color: "#bbf7d0",
    };
  }

  if (status === "In Review") {
    return {
      border: "rgba(249,115,22,0.42)",
      background: "rgba(124,45,18,0.28)",
      color: "#fdba74",
    };
  }

  if (status === "Rejected") {
    return {
      border: "rgba(107,114,128,0.42)",
      background: "rgba(55,65,81,0.24)",
      color: "#d1d5db",
    };
  }

  return {
    border: "rgba(250,204,21,0.4)",
    background: "rgba(250,204,21,0.12)",
    color: "#fef08a",
  };
}

export default function RequestCard({
  request,
  onOpen,
  onAcknowledge,
  onMarkInReview,
  onComplete,
  busyAction = "",
}) {
  const statusTheme = getStatusTheme(request.status);
  const isBusy = Boolean(busyAction);
  const isNewRequest = request.status === "New";
  const isAcknowledged = Boolean(request.acknowledged);
  const isCompleted = request.status === "Completed";

  return (
    <article
      style={{
        ...cardStyle,
        borderColor: isNewRequest ? "rgba(250,204,21,0.42)" : "#2a2a2a",
        background: isNewRequest
          ? "linear-gradient(180deg, rgba(250,204,21,0.08), rgba(17,17,17,0.98))"
          : "rgba(17,17,17,0.96)",
      }}
    >
      <div style={headerStyle}>
        <div style={headerMetaStyle}>
          <span style={idPillStyle}>Submission #{request.id}</span>
          <span
            style={{
              ...statusBadgeStyle,
              borderColor: statusTheme.border,
              background: statusTheme.background,
              color: statusTheme.color,
            }}
          >
            {request.status}
          </span>
          <span
            style={{
              ...ackBadgeStyle,
              ...(isAcknowledged ? acknowledgedStyle : notAcknowledgedStyle),
            }}
          >
            {isAcknowledged ? "Acknowledged" : "Needs Ack"}
          </span>
        </div>

        <div style={dateTextStyle}>{formatSubmissionDate(request.submittedAt)}</div>
      </div>

      <div style={contentGridStyle}>
        <div style={contentMainStyle}>
          <h4 style={titleStyle}>{request.formType}</h4>
          <p style={previewStyle}>
            {request.previewText ||
              "Open the request to review the full submitted details."}
          </p>
        </div>

        <div style={metaGridStyle}>
          <div>
            <div style={metaLabelStyle}>Employee Name</div>
            <div style={metaValueStyle}>{request.employeeName || "Not provided"}</div>
          </div>

          <div>
            <div style={metaLabelStyle}>Department</div>
            <div style={metaValueStyle}>{request.department || "Not provided"}</div>
          </div>

          <div>
            <div style={metaLabelStyle}>Form Type</div>
            <div style={metaValueStyle}>{request.formType}</div>
          </div>

          <div>
            <div style={metaLabelStyle}>Current Status</div>
            <div style={metaValueStyle}>{request.status}</div>
          </div>

          {isCompleted ? (
            <div>
              <div style={metaLabelStyle}>Completed By</div>
              <div style={metaValueStyle}>{request.completedBy || "Not recorded"}</div>
            </div>
          ) : null}

          {isCompleted ? (
            <div>
              <div style={metaLabelStyle}>Completed On</div>
              <div style={metaValueStyle}>
                {request.completedAt
                  ? formatSubmissionDate(request.completedAt)
                  : "Not recorded"}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div style={actionsWrapStyle}>
        <button type="button" style={openButtonStyle} onClick={onOpen}>
          Open
        </button>

        <button
          type="button"
          style={{
            ...utilityButtonStyle,
            ...(isAcknowledged ? disabledActionStyle : acknowledgeButtonStyle),
          }}
          onClick={onAcknowledge}
          disabled={isBusy || isAcknowledged}
        >
          {busyAction === "acknowledge"
            ? "Acknowledging..."
            : isAcknowledged
              ? "Acknowledged"
              : "Acknowledge"}
        </button>

        <button
          type="button"
          style={{
            ...utilityButtonStyle,
            ...reviewButtonStyle,
            ...(isBusy || request.status === "In Review" ? disabledActionStyle : {}),
          }}
          onClick={onMarkInReview}
          disabled={isBusy || request.status === "In Review"}
        >
          {busyAction === "status-In Review" ? "Updating..." : "Mark In Review"}
        </button>

        <button
          type="button"
          style={{
            ...utilityButtonStyle,
            ...completeButtonStyle,
            ...(isBusy || request.status === "Completed" ? disabledActionStyle : {}),
          }}
          onClick={onComplete}
          disabled={isBusy || request.status === "Completed"}
        >
          {busyAction === "status-Completed" ? "Completing..." : "Complete"}
        </button>
      </div>
    </article>
  );
}

const cardStyle = {
  border: "1px solid #2a2a2a",
  borderRadius: "20px",
  padding: "20px",
  boxShadow: "0 16px 30px rgba(0, 0, 0, 0.18)",
};

const headerStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: "12px",
  flexWrap: "wrap",
};

const headerMetaStyle = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
  alignItems: "center",
};

const idPillStyle = {
  background: "rgba(220,38,38,0.12)",
  border: "1px solid rgba(220,38,38,0.22)",
  color: "#fca5a5",
  borderRadius: "999px",
  padding: "6px 10px",
  fontSize: "12px",
  fontWeight: 700,
};

const statusBadgeStyle = {
  border: "1px solid transparent",
  borderRadius: "999px",
  padding: "6px 10px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
};

const ackBadgeStyle = {
  borderRadius: "999px",
  padding: "6px 10px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  border: "1px solid transparent",
};

const acknowledgedStyle = {
  background: "rgba(20,83,45,0.24)",
  borderColor: "rgba(34,197,94,0.24)",
  color: "#bbf7d0",
};

const notAcknowledgedStyle = {
  background: "rgba(250,204,21,0.14)",
  borderColor: "rgba(250,204,21,0.24)",
  color: "#fde68a",
};

const dateTextStyle = {
  color: "#d4d4d4",
  fontSize: "13px",
  fontWeight: 700,
};

const contentGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "18px",
  alignItems: "start",
  marginTop: "18px",
};

const contentMainStyle = {
  display: "grid",
  gap: "12px",
};

const titleStyle = {
  margin: 0,
  color: "#fff",
  fontSize: "24px",
  lineHeight: 1.2,
};

const previewStyle = {
  margin: 0,
  color: "#d4d4d4",
  lineHeight: 1.7,
  fontSize: "15px",
  whiteSpace: "pre-wrap",
};

const metaGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
  gap: "14px",
};

const metaLabelStyle = {
  color: "#9ca3af",
  fontSize: "12px",
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  marginBottom: "6px",
};

const metaValueStyle = {
  color: "#f3f4f6",
  fontSize: "15px",
  lineHeight: 1.5,
};

const actionsWrapStyle = {
  display: "flex",
  gap: "10px",
  marginTop: "20px",
  flexWrap: "wrap",
};

const openButtonStyle = {
  background: "var(--company-primary-color)",
  color: "var(--company-secondary-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "14px",
  padding: "12px 16px",
  fontSize: "14px",
  fontWeight: 800,
  cursor: "pointer",
};

const utilityButtonStyle = {
  background: "#171717",
  color: "#fff",
  border: "1px solid #2a2a2a",
  borderRadius: "14px",
  padding: "12px 16px",
  fontSize: "14px",
  fontWeight: 700,
  cursor: "pointer",
};

const acknowledgeButtonStyle = {
  borderColor: "rgba(250,204,21,0.24)",
  color: "#fde68a",
};

const reviewButtonStyle = {
  borderColor: "rgba(249,115,22,0.24)",
  color: "#fdba74",
};

const completeButtonStyle = {
  borderColor: "rgba(34,197,94,0.24)",
  color: "#bbf7d0",
};

const disabledActionStyle = {
  opacity: 0.6,
  cursor: "not-allowed",
};
