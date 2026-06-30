import SectionTitle from "./SectionTitle";

export default function ToolSectionCard({
  eyebrow,
  title,
  description,
  children,
}) {
  return (
    <section style={cardStyle}>
      <div style={accentBarStyle} />

      <div style={contentStyle}>
        <SectionTitle
          eyebrow={eyebrow}
          title={title}
          description={description}
          as="h3"
          titleStyle={titleStyle}
          descriptionStyle={descriptionStyle}
        />

        {children}
      </div>
    </section>
  );
}

const cardStyle = {
  background: "rgba(15,15,15,0.96)",
  border: "1px solid #2a2a2a",
  borderRadius: "22px",
  overflow: "hidden",
  marginBottom: "24px",
  boxShadow: "0 18px 38px rgba(0, 0, 0, 0.18)",
};

const accentBarStyle = {
  height: "4px",
  width: "100%",
  background:
    "linear-gradient(90deg, var(--company-accent-color), var(--company-warning-color))",
};

const contentStyle = {
  padding: "24px",
};

const titleStyle = {
  color: "var(--company-text-color)",
  fontSize: "30px",
};

const descriptionStyle = {
  maxWidth: "780px",
};
