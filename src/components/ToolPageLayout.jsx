import { Link } from "react-router-dom";

export default function ToolPageLayout({
  eyebrow = "Company Resources",
  title,
  description,
  isAdmin = false,
  adminName = "",
  children,
  actionContent = null,
}) {
  return (
    <>
      <section style={heroStyle}>
        <div style={{ maxWidth: "760px" }}>
          <p style={eyebrowStyle}>{eyebrow}</p>
          <h2 style={titleStyle}>{title}</h2>
          <p style={descriptionStyle}>{description}</p>

          <div style={statusRowStyle}>
            <span
              style={{
                ...statusPillStyle,
                ...(isAdmin ? adminActivePillStyle : viewOnlyPillStyle),
              }}
            >
              {isAdmin
                ? `Admin Controls Enabled${adminName ? `: ${adminName}` : ""}`
                : "View Only"}
            </span>
            <span style={helperCopyStyle}>
              {isAdmin
                ? "Changes save back to the backend JSON files and are ready for future growth."
                : "Admins can sign in from the Admin page to add and manage records here."}
            </span>
          </div>
        </div>

        <div style={heroActionWrapStyle}>
          <Link to="/tools" data-ui-button="true" style={secondaryActionStyle}>
            Back To Tools Center
          </Link>

          {actionContent}
        </div>
      </section>

      {children}
    </>
  );
}

const heroStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: "20px",
  alignItems: "center",
  background:
    "linear-gradient(135deg, color-mix(in srgb, var(--company-accent-color) 42%, transparent), rgba(12,12,12,0.97) 60%, color-mix(in srgb, var(--company-warning-color) 14%, transparent))",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 18%, transparent)",
  borderRadius: "24px",
  padding: "28px",
  marginBottom: "24px",
  boxShadow: "0 24px 60px rgba(0, 0, 0, 0.28)",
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
  color: "var(--company-text-color)",
  fontSize: "clamp(30px, 4vw, 42px)",
  lineHeight: 1.08,
};

const descriptionStyle = {
  margin: 0,
  color: "#e5e7eb",
  lineHeight: 1.7,
  fontSize: "16px",
};

const statusRowStyle = {
  display: "grid",
  gap: "10px",
  marginTop: "18px",
};

const statusPillStyle = {
  width: "fit-content",
  borderRadius: "999px",
  padding: "8px 12px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  border: "1px solid transparent",
};

const adminActivePillStyle = {
  background: "rgba(20,83,45,0.24)",
  borderColor: "rgba(34,197,94,0.24)",
  color: "#bbf7d0",
};

const viewOnlyPillStyle = {
  background:
    "color-mix(in srgb, var(--company-warning-color) 14%, transparent)",
  borderColor:
    "color-mix(in srgb, var(--company-warning-color) 24%, transparent)",
  color: "var(--company-warning-color)",
};

const helperCopyStyle = {
  color: "#d4d4d4",
  lineHeight: 1.6,
  fontSize: "14px",
};

const heroActionWrapStyle = {
  display: "flex",
  gap: "12px",
  justifySelf: "start",
  flexWrap: "wrap",
  alignItems: "center",
};

const secondaryActionStyle = {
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
};
