function formatDate(value) {
  if (!value) {
    return "Date not available";
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsedDate);
}

export default function DocumentCard({ item, isAdmin, onEdit, onDelete }) {
  return (
    <article style={cardStyle}>
      <div style={headerStyle}>
        <span style={fileTypeBadgeStyle}>
          {item.fileExtension || "FILE"}
        </span>
        <span style={metaTextStyle}>Updated {formatDate(item.updatedAt)}</span>
      </div>

      <div style={contentStyle}>
        <h4 style={titleStyle}>{item.title || "Untitled Document"}</h4>
        <p style={descriptionStyle}>
          {item.description || "No description has been added for this document yet."}
        </p>
      </div>

      <div style={fileMetaWrapStyle}>
        <span style={tagStyle}>{item.originalFileName || "Saved document"}</span>
        <span style={tagStyle}>{item.department || "Department not set"}</span>
      </div>

      <div style={actionsWrapStyle}>
        <a
          href={item.fileUrl}
          target="_blank"
          rel="noreferrer"
          data-ui-button="true"
          style={primaryLinkStyle}
        >
          Open / Print
        </a>

        <a
          href={item.fileUrl}
          download={item.originalFileName || true}
          data-ui-button="true"
          style={secondaryLinkStyle}
        >
          Download
        </a>
      </div>

      {isAdmin ? (
        <div style={actionsWrapStyle}>
          <button
            type="button"
            style={secondaryButtonStyle}
            onClick={() => onEdit?.(item)}
          >
            Edit
          </button>

          <button
            type="button"
            style={dangerButtonStyle}
            onClick={() => onDelete?.(item)}
          >
            Delete
          </button>
        </div>
      ) : null}
    </article>
  );
}

const cardStyle = {
  background: "rgba(18,18,18,0.98)",
  border: "1px solid #2a2a2a",
  borderRadius: "20px",
  padding: "20px",
  display: "grid",
  gap: "14px",
  boxShadow: "0 18px 32px rgba(0, 0, 0, 0.18)",
};

const headerStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "10px",
  flexWrap: "wrap",
};

const fileTypeBadgeStyle = {
  background:
    "color-mix(in srgb, var(--company-accent-color) 14%, transparent)",
  border:
    "1px solid color-mix(in srgb, var(--company-accent-color) 24%, transparent)",
  color: "var(--company-accent-color)",
  borderRadius: "999px",
  padding: "6px 10px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
};

const metaTextStyle = {
  color: "#d4d4d4",
  fontSize: "13px",
  fontWeight: 700,
};

const contentStyle = {
  display: "grid",
  gap: "10px",
};

const titleStyle = {
  margin: 0,
  color: "var(--company-text-color)",
  fontSize: "22px",
};

const descriptionStyle = {
  margin: 0,
  color: "#d4d4d4",
  fontSize: "15px",
  lineHeight: 1.7,
};

const fileMetaWrapStyle = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
};

const tagStyle = {
  background:
    "color-mix(in srgb, var(--company-warning-color) 12%, transparent)",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 18%, transparent)",
  color: "var(--company-warning-color)",
  borderRadius: "999px",
  padding: "7px 12px",
  fontSize: "12px",
  fontWeight: 700,
};

const actionsWrapStyle = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
};

const primaryLinkStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "var(--company-primary-color)",
  color: "var(--company-secondary-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 800,
  textDecoration: "none",
};

const secondaryLinkStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#171717",
  color: "var(--company-text-color)",
  border: "1px solid #2a2a2a",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 700,
  textDecoration: "none",
};

const secondaryButtonStyle = {
  background: "#171717",
  color: "var(--company-text-color)",
  border: "1px solid #2a2a2a",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 700,
  cursor: "pointer",
};

const dangerButtonStyle = {
  background: "transparent",
  color: "#fca5a5",
  border: "1px solid rgba(239,68,68,0.28)",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 700,
  cursor: "pointer",
};
