import { useState } from "react";

export default function CategoryCard({
  title,
  description,
  count,
  countLabel = "docs/forms",
  footerText = "Centralized company resources",
  isActive = false,
  onClick,
}) {
  const [isHovered, setIsHovered] = useState(false);
  const isInteractive = typeof onClick === "function";
  const isHighlighted = isHovered || isActive;
  const WrapperTag = isInteractive ? "button" : "article";

  return (
    <WrapperTag
      {...(isInteractive
        ? {
            type: "button",
            onClick,
          }
        : {})}
      style={{
        width: "100%",
        textAlign: "left",
        background: isHighlighted
          ? "linear-gradient(180deg, color-mix(in srgb, var(--company-accent-color) 18%, rgba(12,12,12,0.98)), rgba(12,12,12,0.98))"
          : "rgba(16,16,16,0.96)",
        border: `1px solid ${
          isActive
            ? "var(--company-warning-color)"
            : isHighlighted
              ? "var(--company-accent-color)"
              : "#2a2a2a"
        }`,
        borderRadius: "20px",
        padding: "22px",
        minHeight: "220px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        appearance: "none",
        boxShadow: isHovered
          ? "0 18px 32px rgba(0, 0, 0, 0.3)"
          : "0 12px 24px rgba(0, 0, 0, 0.16)",
        transform: isHovered ? "translateY(-4px)" : "translateY(0)",
        transition: "all 0.2s ease",
        cursor: isInteractive ? "pointer" : "default",
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div>
        <div style={cardHeaderStyle}>
          <span
            style={{
              ...categoryPillStyle,
              ...(isActive ? activeCategoryPillStyle : null),
            }}
          >
            {isActive ? "Selected" : "Category"}
          </span>
          <span style={countPillStyle}>
            {count} {countLabel}
          </span>
        </div>

        <h4 style={titleStyle}>{title}</h4>
        <p style={descriptionStyle}>{description}</p>
      </div>

      <div style={footerStyle}>
        <span
          style={{
            ...footerAccentStyle,
            ...(isActive ? activeFooterAccentStyle : null),
          }}
        />
        <span style={footerTextStyle}>{footerText}</span>
      </div>
    </WrapperTag>
  );
}

const cardHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "12px",
};

const categoryPillStyle = {
  background:
    "color-mix(in srgb, var(--company-accent-color) 14%, transparent)",
  border:
    "1px solid color-mix(in srgb, var(--company-accent-color) 26%, transparent)",
  color: "var(--company-accent-color)",
  borderRadius: "999px",
  padding: "6px 10px",
  fontSize: "11px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const activeCategoryPillStyle = {
  background:
    "color-mix(in srgb, var(--company-warning-color) 14%, transparent)",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 24%, transparent)",
  color: "var(--company-warning-color)",
};

const countPillStyle = {
  background:
    "color-mix(in srgb, var(--company-warning-color) 12%, transparent)",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 18%, transparent)",
  color: "var(--company-warning-color)",
  borderRadius: "999px",
  padding: "6px 10px",
  fontSize: "12px",
  fontWeight: 700,
  whiteSpace: "nowrap",
};

const titleStyle = {
  margin: "18px 0 10px",
  color: "var(--company-text-color)",
  fontSize: "24px",
};

const descriptionStyle = {
  margin: 0,
  color: "#cfcfcf",
  lineHeight: 1.7,
  fontSize: "15px",
};

const footerStyle = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  color: "#a3a3a3",
  fontSize: "13px",
};

const footerAccentStyle = {
  width: "30px",
  height: "3px",
  background: "var(--company-warning-color)",
  borderRadius: "999px",
};

const activeFooterAccentStyle = {
  background:
    "linear-gradient(90deg, var(--company-accent-color), var(--company-warning-color))",
};

const footerTextStyle = {
  textTransform: "uppercase",
  letterSpacing: "0.08em",
};
