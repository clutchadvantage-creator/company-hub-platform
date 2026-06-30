import { useState } from "react";

import ToolPageLayout from "../../components/ToolPageLayout";
import ToolSectionCard from "../../components/ToolSectionCard";
import useOptionalAdminSession from "../../hooks/useOptionalAdminSession";

function formatNumber(value, digits = 4) {
  if (!Number.isFinite(value)) {
    return "";
  }

  return String(Number.parseFloat(value.toFixed(digits)));
}

function parseNumericInput(value) {
  if (value === "") {
    return null;
  }

  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) ? parsedValue : null;
}

function greatestCommonDivisor(leftValue, rightValue) {
  let a = Math.abs(leftValue);
  let b = Math.abs(rightValue);

  while (b) {
    [a, b] = [b, a % b];
  }

  return a || 1;
}

function decimalToFraction(value, maxDenominator = 64) {
  if (!Number.isFinite(value)) {
    return "";
  }

  const sign = value < 0 ? "-" : "";
  const absoluteValue = Math.abs(value);
  const wholeNumber = Math.floor(absoluteValue);
  const decimalPart = absoluteValue - wholeNumber;

  if (decimalPart === 0) {
    return `${sign}${wholeNumber}`;
  }

  let bestNumerator = 0;
  let bestDenominator = 1;
  let smallestDifference = Number.POSITIVE_INFINITY;

  for (
    let denominator = 1;
    denominator <= maxDenominator;
    denominator += 1
  ) {
    const numerator = Math.round(decimalPart * denominator);
    const approximation = numerator / denominator;
    const difference = Math.abs(decimalPart - approximation);

    if (difference < smallestDifference) {
      smallestDifference = difference;
      bestNumerator = numerator;
      bestDenominator = denominator;
    }
  }

  const divisor = greatestCommonDivisor(bestNumerator, bestDenominator);
  const reducedNumerator = bestNumerator / divisor;
  const reducedDenominator = bestDenominator / divisor;

  if (wholeNumber === 0) {
    return `${sign}${reducedNumerator}/${reducedDenominator}`;
  }

  return `${sign}${wholeNumber} ${reducedNumerator}/${reducedDenominator}`;
}

function parseFraction(value) {
  const normalizedValue = String(value || "").trim();

  if (!normalizedValue) {
    return null;
  }

  if (/^-?\d+(\.\d+)?$/.test(normalizedValue)) {
    return Number(normalizedValue);
  }

  const parts = normalizedValue.split(" ");

  if (parts.length === 2 && parts[1].includes("/")) {
    const wholeNumber = Number(parts[0]);
    const [numerator, denominator] = parts[1].split("/").map(Number);

    if (!Number.isFinite(wholeNumber) || !numerator || !denominator) {
      return null;
    }

    return wholeNumber + numerator / denominator;
  }

  if (normalizedValue.includes("/")) {
    const [numerator, denominator] = normalizedValue.split("/").map(Number);

    if (!numerator || !denominator) {
      return null;
    }

    return numerator / denominator;
  }

  return null;
}

function ConverterCard({
  title,
  description,
  leftLabel,
  leftValue,
  onLeftChange,
  rightLabel,
  rightValue,
  onRightChange,
}) {
  return (
    <article style={converterCardStyle}>
      <h4 style={converterTitleStyle}>{title}</h4>
      <p style={converterDescriptionStyle}>{description}</p>

      <div style={converterFieldsStyle}>
        <label style={fieldStyle}>
          <span style={fieldLabelStyle}>{leftLabel}</span>
          <input
            type="text"
            value={leftValue}
            onChange={(event) => onLeftChange(event.target.value)}
            style={inputStyle}
          />
        </label>

        <label style={fieldStyle}>
          <span style={fieldLabelStyle}>{rightLabel}</span>
          <input
            type="text"
            value={rightValue}
            onChange={(event) => onRightChange(event.target.value)}
            style={inputStyle}
          />
        </label>
      </div>
    </article>
  );
}

export default function UnitConverter() {
  const { isAdmin, adminName } = useOptionalAdminSession();
  const [inchValue, setInchValue] = useState("");
  const [millimeterValue, setMillimeterValue] = useState("");
  const [feetValue, setFeetValue] = useState("");
  const [feetMillimeterValue, setFeetMillimeterValue] = useState("");
  const [fractionValue, setFractionValue] = useState("");
  const [decimalValue, setDecimalValue] = useState("");
  const [poundsValue, setPoundsValue] = useState("");
  const [kilogramsValue, setKilogramsValue] = useState("");

  function handleInchesChange(value) {
    setInchValue(value);
    const parsedValue = parseNumericInput(value);
    setMillimeterValue(parsedValue === null ? "" : formatNumber(parsedValue * 25.4));
  }

  function handleMillimetersChange(value) {
    setMillimeterValue(value);
    const parsedValue = parseNumericInput(value);
    setInchValue(parsedValue === null ? "" : formatNumber(parsedValue / 25.4));
  }

  function handleFeetChange(value) {
    setFeetValue(value);
    const parsedValue = parseNumericInput(value);
    setFeetMillimeterValue(
      parsedValue === null ? "" : formatNumber(parsedValue * 304.8),
    );
  }

  function handleFeetMillimetersChange(value) {
    setFeetMillimeterValue(value);
    const parsedValue = parseNumericInput(value);
    setFeetValue(parsedValue === null ? "" : formatNumber(parsedValue / 304.8));
  }

  function handleFractionChange(value) {
    setFractionValue(value);
    const parsedValue = parseFraction(value);
    setDecimalValue(parsedValue === null ? "" : formatNumber(parsedValue, 6));
  }

  function handleDecimalChange(value) {
    setDecimalValue(value);
    const parsedValue = parseNumericInput(value);
    setFractionValue(parsedValue === null ? "" : decimalToFraction(parsedValue));
  }

  function handlePoundsChange(value) {
    setPoundsValue(value);
    const parsedValue = parseNumericInput(value);
    setKilogramsValue(
      parsedValue === null ? "" : formatNumber(parsedValue * 0.45359237, 5),
    );
  }

  function handleKilogramsChange(value) {
    setKilogramsValue(value);
    const parsedValue = parseNumericInput(value);
    setPoundsValue(
      parsedValue === null ? "" : formatNumber(parsedValue / 0.45359237, 5),
    );
  }

  return (
    <>
      <ToolPageLayout
        eyebrow="Unit Converter"
        title="Quick shop-floor conversions"
        description="Use the built-in converters below for common dimension, fraction, and weight conversions without leaving the internal hub."
        isAdmin={isAdmin}
        adminName={adminName}
      />

      <ToolSectionCard
        eyebrow="Conversion Tools"
        title="Run fast calculations"
        description="Each converter updates both directions so employees can work from whichever measurement they already have."
      >
        <div style={converterGridStyle}>
          <ConverterCard
            title="Inches ↔ Millimeters"
            description="Convert standard inch measurements into millimeters and back."
            leftLabel="Inches"
            leftValue={inchValue}
            onLeftChange={handleInchesChange}
            rightLabel="Millimeters"
            rightValue={millimeterValue}
            onRightChange={handleMillimetersChange}
          />

          <ConverterCard
            title="Feet ↔ Millimeters"
            description="Convert larger foot-based measurements into millimeters and back."
            leftLabel="Feet"
            leftValue={feetValue}
            onLeftChange={handleFeetChange}
            rightLabel="Millimeters"
            rightValue={feetMillimeterValue}
            onRightChange={handleFeetMillimetersChange}
          />

          <ConverterCard
            title="Fraction ↔ Decimal"
            description="Convert common fractions like 3/8 or 1 1/2 into decimals and decimal values back into fractions."
            leftLabel="Fraction"
            leftValue={fractionValue}
            onLeftChange={handleFractionChange}
            rightLabel="Decimal"
            rightValue={decimalValue}
            onRightChange={handleDecimalChange}
          />

          <ConverterCard
            title="Pounds ↔ Kilograms"
            description="Convert between pounds and kilograms for shipping, lifting, and material weight checks."
            leftLabel="Pounds"
            leftValue={poundsValue}
            onLeftChange={handlePoundsChange}
            rightLabel="Kilograms"
            rightValue={kilogramsValue}
            onRightChange={handleKilogramsChange}
          />
        </div>
      </ToolSectionCard>
    </>
  );
}

const converterGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "16px",
};

const converterCardStyle = {
  background: "rgba(18,18,18,0.98)",
  border: "1px solid #2a2a2a",
  borderRadius: "20px",
  padding: "20px",
  display: "grid",
  gap: "14px",
};

const converterTitleStyle = {
  margin: 0,
  color: "#fff",
  fontSize: "22px",
};

const converterDescriptionStyle = {
  margin: 0,
  color: "#d4d4d4",
  lineHeight: 1.7,
  fontSize: "15px",
};

const converterFieldsStyle = {
  display: "grid",
  gap: "14px",
};

const fieldStyle = {
  display: "grid",
  gap: "8px",
};

const fieldLabelStyle = {
  color: "#f5f5f5",
  fontWeight: 700,
  fontSize: "14px",
};

const inputStyle = {
  width: "100%",
  background: "#121212",
  color: "#fff",
  border: "1px solid #2c2c2c",
  borderRadius: "14px",
  padding: "13px 14px",
  fontSize: "15px",
  outline: "none",
  minHeight: "50px",
};
