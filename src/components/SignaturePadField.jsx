import { useEffect, useRef } from "react";

const SIGNATURE_PAD_HEIGHT = 180;

function isDataUrl(value) {
  return typeof value === "string" && /^data:image\/[a-z0-9.+-]+;base64,/i.test(value);
}

export default function SignaturePadField({
  value = "",
  onChange,
  disabled = false,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef(null);
  const hasSignature = Boolean(value);

  useEffect(() => {
    function resizeAndRedraw() {
      const wrapper = wrapperRef.current;
      const canvas = canvasRef.current;

      if (!wrapper || !canvas) {
        return;
      }

      const nextWidth = Math.max(Math.floor(wrapper.clientWidth || 320), 1);
      const nextHeight = SIGNATURE_PAD_HEIGHT;
      const devicePixelRatio = window.devicePixelRatio || 1;
      const context = canvas.getContext("2d");

      if (!context) {
        return;
      }

      canvas.width = Math.max(Math.floor(nextWidth * devicePixelRatio), 1);
      canvas.height = Math.max(Math.floor(nextHeight * devicePixelRatio), 1);
      canvas.style.width = `${nextWidth}px`;
      canvas.style.height = `${nextHeight}px`;

      context.setTransform(1, 0, 0, 1, 0, 0);
      context.scale(devicePixelRatio, devicePixelRatio);
      context.clearRect(0, 0, nextWidth, nextHeight);
      context.lineCap = "round";
      context.lineJoin = "round";
      context.lineWidth = 2.5;
      context.strokeStyle = "#f8fafc";
      context.fillStyle = "#f8fafc";

      if (!isDataUrl(value)) {
        return;
      }

      const image = new Image();
      image.onload = () => {
        context.clearRect(0, 0, nextWidth, nextHeight);
        context.drawImage(image, 0, 0, nextWidth, nextHeight);
      };
      image.src = value;
    }

    resizeAndRedraw();
    window.addEventListener("resize", resizeAndRedraw);

    return () => {
      window.removeEventListener("resize", resizeAndRedraw);
    };
  }, [value]);

  function getDrawingContext() {
    const canvas = canvasRef.current;

    if (!canvas) {
      return null;
    }

    return canvas.getContext("2d");
  }

  function getRelativePoint(event) {
    const canvas = canvasRef.current;

    if (!canvas) {
      return null;
    }

    const boundingBox = canvas.getBoundingClientRect();

    return {
      x: event.clientX - boundingBox.left,
      y: event.clientY - boundingBox.top,
    };
  }

  function drawDot(point) {
    const context = getDrawingContext();

    if (!context || !point) {
      return;
    }

    context.beginPath();
    context.arc(point.x, point.y, 1.5, 0, Math.PI * 2);
    context.fill();
  }

  function drawLine(startPoint, endPoint) {
    const context = getDrawingContext();

    if (!context || !startPoint || !endPoint) {
      return;
    }

    context.beginPath();
    context.moveTo(startPoint.x, startPoint.y);
    context.lineTo(endPoint.x, endPoint.y);
    context.stroke();
  }

  function saveSignature() {
    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    onChange?.(canvas.toDataURL("image/png"));
  }

  function handlePointerDown(event) {
    if (disabled) {
      return;
    }

    event.preventDefault();
    const point = getRelativePoint(event);

    if (!point) {
      return;
    }

    isDrawingRef.current = true;
    lastPointRef.current = point;
    drawDot(point);

    if (typeof event.currentTarget.setPointerCapture === "function") {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  }

  function handlePointerMove(event) {
    if (disabled || !isDrawingRef.current) {
      return;
    }

    event.preventDefault();
    const point = getRelativePoint(event);

    if (!point) {
      return;
    }

    drawLine(lastPointRef.current, point);
    lastPointRef.current = point;
  }

  function handlePointerUp(event) {
    if (!isDrawingRef.current) {
      return;
    }

    isDrawingRef.current = false;
    lastPointRef.current = null;

    if (typeof event.currentTarget.releasePointerCapture === "function") {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore release errors if the pointer is already gone.
      }
    }

    saveSignature();
  }

  function handleClearSignature() {
    const canvas = canvasRef.current;
    const context = getDrawingContext();

    if (canvas && context) {
      context.clearRect(0, 0, canvas.clientWidth, SIGNATURE_PAD_HEIGHT);
    }

    isDrawingRef.current = false;
    lastPointRef.current = null;
    onChange?.("");
  }

  return (
    <div style={signatureFieldStyle}>
      <div ref={wrapperRef} style={signaturePadWrapperStyle}>
        {!hasSignature ? (
          <div style={signaturePlaceholderStyle}>
            Sign here with a mouse, touch, or stylus
          </div>
        ) : null}

        <canvas
          ref={canvasRef}
          style={{
            ...signatureCanvasStyle,
            cursor: disabled ? "not-allowed" : "crosshair",
            opacity: disabled ? 0.7 : 1,
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      </div>

      <div style={signatureFooterStyle}>
        <span style={signatureHelpTextStyle}>
          {hasSignature
            ? "Signature captured and ready to submit."
            : "A saved digital signature will appear here once you sign."}
        </span>

        <button
          type="button"
          style={clearButtonStyle}
          onClick={handleClearSignature}
          disabled={disabled || !hasSignature}
        >
          Clear Signature
        </button>
      </div>
    </div>
  );
}

const signatureFieldStyle = {
  display: "grid",
  gap: "10px",
};

const signaturePadWrapperStyle = {
  position: "relative",
  minHeight: `${SIGNATURE_PAD_HEIGHT}px`,
  background:
    "linear-gradient(180deg, rgba(16,16,16,0.98), rgba(10,10,10,0.98))",
  border: "1px solid rgba(250,204,21,0.2)",
  borderRadius: "18px",
  overflow: "hidden",
};

const signatureCanvasStyle = {
  display: "block",
  width: "100%",
  height: `${SIGNATURE_PAD_HEIGHT}px`,
  touchAction: "none",
};

const signaturePlaceholderStyle = {
  position: "absolute",
  inset: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "#737373",
  fontSize: "14px",
  fontWeight: 700,
  letterSpacing: "0.04em",
  textAlign: "center",
  padding: "18px",
  pointerEvents: "none",
};

const signatureFooterStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "12px",
  flexWrap: "wrap",
};

const signatureHelpTextStyle = {
  color: "#d4d4d4",
  fontSize: "13px",
  lineHeight: 1.6,
};

const clearButtonStyle = {
  background: "transparent",
  color: "#fca5a5",
  border: "1px solid rgba(239,68,68,0.3)",
  borderRadius: "12px",
  padding: "10px 14px",
  fontWeight: 700,
  cursor: "pointer",
};
