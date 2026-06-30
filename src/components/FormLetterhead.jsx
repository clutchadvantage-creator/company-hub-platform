import { useCompanyProfile } from "../hooks/useCompanyProfile";
import { buildFormBranding } from "../utils/formBranding";

export default function FormLetterhead({ formTitle }) {
  const { currentProfile } = useCompanyProfile();
  const formBranding = buildFormBranding(currentProfile);

  return (
    <section style={letterheadStyle}>
      <div style={letterheadTopRowStyle}>
        {formBranding.logoUrl ? (
          <div style={logoWrapStyle}>
            <img
              src={formBranding.logoUrl}
              alt={`${formBranding.companyName} logo`}
              style={logoStyle}
            />
          </div>
        ) : null}

        <div style={letterheadCopyStyle}>
          <p style={eyebrowStyle}>{formBranding.companyName}</p>
          <h4 style={hubTitleStyle}>{formBranding.letterheadTitle}</h4>
          <p style={subtitleStyle}>{formBranding.letterheadSubtitle}</p>
        </div>
      </div>

      <div style={formTitlePanelStyle}>
        <div style={formTitleLabelStyle}>Form</div>
        <div style={formTitleStyle}>{formTitle}</div>
      </div>
    </section>
  );
}

const letterheadStyle = {
  display: "grid",
  gap: "18px",
  background:
    "linear-gradient(135deg, color-mix(in srgb, var(--company-accent-color) 22%, transparent), rgba(12,12,12,0.98) 58%, color-mix(in srgb, var(--company-warning-color) 10%, transparent))",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 18%, transparent)",
  borderRadius: "20px",
  padding: "20px",
  marginBottom: "18px",
};

const letterheadTopRowStyle = {
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  gap: "16px",
  alignItems: "center",
};

const logoWrapStyle = {
  width: "92px",
  height: "92px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "rgba(10,10,10,0.88)",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 18%, transparent)",
  borderRadius: "18px",
  padding: "10px",
};

const logoStyle = {
  display: "block",
  width: "100%",
  height: "100%",
  objectFit: "contain",
};

const letterheadCopyStyle = {
  minWidth: 0,
};

const eyebrowStyle = {
  margin: 0,
  color: "var(--company-warning-color)",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
};

const hubTitleStyle = {
  margin: "10px 0 8px",
  color: "var(--company-text-color)",
  fontSize: "28px",
  lineHeight: 1.1,
};

const subtitleStyle = {
  margin: 0,
  color: "#d4d4d4",
  fontSize: "14px",
  lineHeight: 1.7,
};

const formTitlePanelStyle = {
  display: "grid",
  gap: "6px",
  paddingTop: "16px",
  borderTop:
    "1px solid color-mix(in srgb, var(--company-warning-color) 14%, transparent)",
};

const formTitleLabelStyle = {
  color: "var(--company-accent-color)",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
};

const formTitleStyle = {
  color: "var(--company-text-color)",
  fontSize: "24px",
  fontWeight: 800,
  lineHeight: 1.3,
};
