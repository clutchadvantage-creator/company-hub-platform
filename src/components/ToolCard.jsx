import { useState } from "react";
import { Link } from "react-router-dom";

export default function ToolCard({
  iconLabel,
  title,
  description,
  to,
}) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <article
      style={{
        background: isHovered
          ? "linear-gradient(180deg, color-mix(in srgb, var(--company-accent-color) 18%, transparent), rgba(15,15,15,0.98))"
          : "rgba(16,16,16,0.96)",
        border: `1px solid ${
          isHovered
            ? "color-mix(in srgb, var(--company-warning-color) 28%, transparent)"
            : "#2a2a2a"
        }`,
        borderRadius: "22px",
        overflow: "hidden",
        boxShadow: isHovered
          ? "0 24px 42px rgba(0, 0, 0, 0.26)"
          : "0 16px 30px rgba(0, 0, 0, 0.18)",
        transform: isHovered ? "translateY(-4px)" : "translateY(0)",
        transition: "all 0.2s ease",
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div style={accentBarStyle} />

      <div style={contentStyle}>
        <div style={iconAreaStyle}>{iconLabel}</div>

        <h3 style={titleStyle}>{title}</h3>
        <p style={descriptionStyle}>{description}</p>

        <Link to={to} data-ui-button="true" style={buttonStyle}>
          Open
        </Link>
      </div>
    </article>
  );
}

const accentBarStyle = {
  height: "4px",
  width: "100%",
  background:
    "linear-gradient(90deg, var(--company-accent-color), var(--company-warning-color))",
};

const contentStyle = {
  padding: "22px",
  display: "grid",
  gap: "16px",
  minHeight: "260px",
};

const iconAreaStyle = {
  width: "72px",
  height: "72px",
  borderRadius: "20px",
  display: "grid",
  placeItems: "center",
  background:
    "linear-gradient(135deg, color-mix(in srgb, var(--company-accent-color) 18%, transparent), color-mix(in srgb, var(--company-warning-color) 18%, transparent))",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 18%, transparent)",
  color: "var(--company-warning-color)",
  fontSize: "14px",
  fontWeight: 900,
  letterSpacing: "0.08em",
};

const titleStyle = {
  margin: 0,
  color: "var(--company-text-color)",
  fontSize: "24px",
  lineHeight: 1.15,
};

const descriptionStyle = {
  margin: 0,
  color: "#d4d4d4",
  lineHeight: 1.7,
  fontSize: "15px",
};

const buttonStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "fit-content",
  background: "var(--company-primary-color)",
  color: "var(--company-secondary-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 800,
};
