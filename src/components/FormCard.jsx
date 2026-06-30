import { useState } from "react";

export default function FormCard({ title, description, onOpen }) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <article
      style={{
        background: isHovered
          ? "linear-gradient(180deg, color-mix(in srgb, var(--company-accent-color) 20%, transparent), rgba(15,15,15,0.98))"
          : "rgba(18,18,18,0.96)",
        border: `1px solid ${
          isHovered ? "var(--company-warning-color)" : "#2a2a2a"
        }`,
        borderRadius: "20px",
        padding: "22px",
        minHeight: "230px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxShadow: isHovered
          ? "0 20px 36px rgba(0, 0, 0, 0.3)"
          : "0 12px 24px rgba(0, 0, 0, 0.16)",
        transform: isHovered ? "translateY(-4px)" : "translateY(0)",
        transition: "all 0.2s ease",
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div>
        <span style={pillStyle}>Digital Form</span>

        <h4 style={titleStyle}>{title}</h4>
        <p style={descriptionStyle}>{description}</p>
      </div>

      <button type="button" style={buttonStyle} onClick={onOpen}>
        Open Form
      </button>
    </article>
  );
}

const pillStyle = {
  display: "inline-flex",
  alignItems: "center",
  background:
    "color-mix(in srgb, var(--company-warning-color) 12%, transparent)",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 18%, transparent)",
  color: "var(--company-warning-color)",
  borderRadius: "999px",
  padding: "6px 10px",
  fontSize: "11px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const titleStyle = {
  margin: "18px 0 10px",
  color: "var(--company-text-color)",
  fontSize: "24px",
};

const descriptionStyle = {
  margin: 0,
  color: "#d4d4d4",
  lineHeight: 1.7,
  fontSize: "15px",
};

const buttonStyle = {
  width: "100%",
  background: "var(--company-primary-color)",
  color: "var(--company-secondary-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "14px",
  padding: "14px 16px",
  fontSize: "15px",
  fontWeight: 800,
  cursor: "pointer",
  transition: "all 0.2s ease",
};
