import { useEffect } from "react";

export default function FormModal({
  isOpen,
  title,
  description,
  onClose,
  children,
}) {
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div style={overlayStyle} onMouseDown={onClose}>
      <div style={modalStyle} onMouseDown={(event) => event.stopPropagation()}>
        <div style={headerStyle}>
          <div>
            <p style={eyebrowStyle}>Digital Submission</p>
            <h3 style={titleStyle}>{title}</h3>
            <p style={descriptionStyle}>{description}</p>
          </div>

          <button type="button" style={closeButtonStyle} onClick={onClose}>
            Close
          </button>
        </div>

        <div>{children}</div>
      </div>
    </div>
  );
}

const overlayStyle = {
  position: "fixed",
  inset: 0,
  background: "rgba(0, 0, 0, 0.74)",
  backdropFilter: "blur(4px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "24px",
  zIndex: 1000,
};

const modalStyle = {
  width: "min(760px, 100%)",
  maxHeight: "90vh",
  overflowY: "auto",
  background: "var(--company-panel-color)",
  border:
    "1px solid color-mix(in srgb, var(--company-accent-color) 20%, #2a2a2a)",
  borderRadius: "24px",
  padding: "24px",
  boxShadow: "0 30px 80px rgba(0, 0, 0, 0.45)",
};

const headerStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: "16px",
  alignItems: "flex-start",
  flexWrap: "wrap",
  marginBottom: "24px",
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
  margin: "10px 0 10px",
  color: "var(--company-text-color)",
  fontSize: "30px",
};

const descriptionStyle = {
  margin: 0,
  color: "#cfcfcf",
  lineHeight: 1.6,
  maxWidth: "520px",
};

const closeButtonStyle = {
  background: "#151515",
  color: "var(--company-text-color)",
  border: "1px solid #2a2a2a",
  borderRadius: "12px",
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 700,
};
