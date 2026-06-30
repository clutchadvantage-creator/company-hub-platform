export default function SectionTitle({
  title,
  eyebrow,
  description,
  titleColor = "var(--company-text-color)",
  as = "h2",
  containerStyle,
  titleStyle,
  descriptionStyle,
  eyebrowStyle,
  dividerStyle,
}) {
  const HeadingTag = as;

  return (
    <div style={{ ...containerBaseStyle, ...containerStyle }}>
      {eyebrow ? (
        <p style={{ ...eyebrowBaseStyle, ...eyebrowStyle }}>{eyebrow}</p>
      ) : null}

      <HeadingTag
        style={{
          ...titleBaseStyle,
          color: titleColor,
          ...titleStyle,
        }}
      >
        {title}
      </HeadingTag>

      <div style={{ ...dividerBaseStyle, ...dividerStyle }} />

      {description ? (
        <p style={{ ...descriptionBaseStyle, ...descriptionStyle }}>
          {description}
        </p>
      ) : null}
    </div>
  );
}

const containerBaseStyle = {
  textAlign: "center",
  marginBottom: "20px",
};

const eyebrowBaseStyle = {
  margin: 0,
  color: "var(--company-accent-color)",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
};

const titleBaseStyle = {
  margin: "10px 0 0",
  textAlign: "center",
};

const dividerBaseStyle = {
  width: "120px",
  height: "2px",
  margin: "12px auto 20px",
  background:
    "linear-gradient(90deg, var(--company-accent-color), var(--company-warning-color))",
  borderRadius: "999px",
};

const descriptionBaseStyle = {
  margin: 0,
  color: "#bdbdbd",
  lineHeight: 1.7,
  fontSize: "15px",
  maxWidth: "760px",
  marginInline: "auto",
};
