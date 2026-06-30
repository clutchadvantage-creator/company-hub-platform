import SectionTitle from "../components/SectionTitle";
import ToolCard from "../components/ToolCard";
import { toolDefinitions } from "../data/toolDefinitions";
import { useCompanyProfile } from "../hooks/useCompanyProfile";

export default function Tools() {
  const { currentProfile } = useCompanyProfile();
  const heroBackground = currentProfile.backgroundImageUrl
    ? `linear-gradient(135deg, color-mix(in srgb, var(--company-accent-color) 40%, rgba(10,10,10,0.56)), rgba(10,10,10,0.82) 52%, color-mix(in srgb, var(--company-warning-color) 12%, transparent)), url(${currentProfile.backgroundImageUrl})`
    : "linear-gradient(135deg, color-mix(in srgb, var(--company-accent-color) 38%, rgba(10,10,10,0.56)), rgba(10,10,10,0.82) 52%, color-mix(in srgb, var(--company-warning-color) 12%, transparent))";

  return (
    <>
      <section style={{ ...heroStyle, backgroundImage: heroBackground }}>
        <div style={heroContentStyle}>
          <p style={eyebrowStyle}>Company Resources & Tools Center</p>
          <h2 style={heroTitleStyle}>
             Home for the operational tools you actually need.
          </h2>
          <p style={heroCopyStyle}>

        </p>

          <div style={heroDividerStyle} />
        </div>
      </section>

      <section style={panelStyle}>
        <SectionTitle
          eyebrow="Tool Modules"
          title="-Resource Center-"
          description="Open a library, lookup, reference page, or shop-floor utility from the cards below."
          as="h3"
          titleStyle={sectionTitleStyle}
          descriptionStyle={sectionDescriptionStyle}
        />

        <div style={toolGridStyle}>
          {toolDefinitions.map((tool) => (
            <ToolCard
              key={tool.id}
              iconLabel={tool.iconLabel}
              title={tool.title}
              description={tool.description}
              to={tool.path}
            />
          ))}
        </div>
      </section>
    </>
  );
}

const heroStyle = {
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  minHeight: "460px",
  backgroundSize: "cover",
  backgroundPosition: "center",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 18%, transparent)",
  borderRadius: "24px",
  padding: "28px",
  marginBottom: "24px",
  boxShadow: "0 24px 60px rgba(0, 0, 0, 0.28)",
};

const heroContentStyle = {
  width: "100%",
  maxWidth: "900px",
  display: "grid",
  justifyItems: "center",
  textAlign: "center",
  gap: "0",
  padding: "28px",
  background: "rgba(8,8,8,0.44)",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 14%, transparent)",
  borderRadius: "22px",
  backdropFilter: "blur(3px)",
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
  color: "var(--company-text-color)",
  fontSize: "clamp(30px, 4vw, 44px)",
  lineHeight: 1.08,
};

const heroCopyStyle = {
  margin: 0,
  color: "#e5e7eb",
  lineHeight: 1.7,
  fontSize: "16px",
  maxWidth: "760px",
};

const heroDividerStyle = {
  width: "160px",
  height: "2px",
  margin: "18px auto 22px",
  background:
    "linear-gradient(90deg, var(--company-accent-color), var(--company-warning-color))",
  borderRadius: "999px",
};

const panelStyle = {
  background: "var(--company-panel-color)",
  border: "1px solid #242424",
  borderRadius: "22px",
  padding: "24px",
  marginBottom: "24px",
  boxShadow: "0 20px 40px rgba(0, 0, 0, 0.2)",
};

const sectionTitleStyle = {
  color: "var(--company-text-color)",
  fontSize: "30px",
};

const sectionDescriptionStyle = {
  maxWidth: "780px",
};

const toolGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "16px",
};
