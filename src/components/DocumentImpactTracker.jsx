import { useEffect, useMemo, useState } from "react";

import { fetchSubmissionImpactSummary } from "../services/formsApi";
import SectionTitle from "./SectionTitle";

function buildImpactMetrics(summary) {
  return [
    {
      label: "Forms Submitted",
      value: summary.formsSubmitted ?? 0,
      accent: "var(--company-accent-color)",
    },
    {
      label: "Paper Forms Avoided",
      value: summary.paperFormsAvoided ?? 0,
      accent: "var(--company-warning-color)",
    },
    {
      label: "Estimated Sheets Saved",
      value: summary.estimatedSheetsSaved ?? 0,
      accent: "color-mix(in srgb, var(--company-warning-color) 82%, #f97316 18%)",
    },
    {
      label: "Requests Sent Digitally",
      value: summary.requestsSentDigitally ?? 0,
      accent: "color-mix(in srgb, var(--company-accent-color) 74%, white 26%)",
    },
    {
      label: "Admin Reviews Pending",
      value: summary.adminReviewsPending ?? 0,
      accent: "color-mix(in srgb, var(--company-warning-color) 88%, white 12%)",
    },
  ];
}

export default function DocumentImpactTracker() {
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isCancelled = false;

    fetchSubmissionImpactSummary()
      .then((data) => {
        if (!isCancelled) {
          setSummary(data);
          setErrorMessage("");
        }
      })
      .catch((error) => {
        if (!isCancelled) {
          setErrorMessage(
            error.message || "Unable to load document impact metrics.",
          );
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  const metrics = useMemo(() => buildImpactMetrics(summary ?? {}), [summary]);

  return (
    <section style={trackerStyle}>
      <div style={headerStyle}>
        <SectionTitle
          eyebrow="Impact Metrics"
          title="-Document Impact Tracker-"
          as="h3"
          titleStyle={titleStyle}
          descriptionStyle={copyStyle}
          description="Track how the hub is replacing paperwork with digital submissions and reducing admin handoffs across the company."
        />
      </div>

      {isLoading ? (
        <div style={infoCardStyle}>Loading document impact metrics...</div>
      ) : null}

      {!isLoading && errorMessage ? (
        <div style={{ ...infoCardStyle, ...errorCardStyle }}>{errorMessage}</div>
      ) : null}

      {!isLoading && !errorMessage ? (
        <div style={metricsGridStyle}>
          {metrics.map((metric) => (
            <article
              key={metric.label}
              style={{
                ...metricCardStyle,
                borderColor: metric.accent,
                boxShadow: `0 14px 28px rgba(0, 0, 0, 0.18), inset 0 1px 0 ${metric.accent}22`,
              }}
            >
              <div style={{ ...metricValueStyle, color: metric.accent }}>
                {metric.value}
              </div>
              <div style={metricLabelStyle}>{metric.label}</div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

const trackerStyle = {
  display: "grid",
  gap: "20px",
  background: "var(--company-panel-color)",
  border: "1px solid #2a2a2a",
  borderRadius: "22px",
  padding: "24px",
  marginBottom: "24px",
};

const headerStyle = {
  marginBottom: "4px",
};

const titleStyle = {
  margin: "10px 0 0",
  color: "var(--company-text-color)",
  fontSize: "30px",
};

const copyStyle = {};

const infoCardStyle = {
  background: "#111111",
  border: "1px solid #2a2a2a",
  borderRadius: "18px",
  padding: "18px",
  color: "#d4d4d4",
};

const errorCardStyle = {
  borderColor: "rgba(239,68,68,0.32)",
  background: "rgba(127,29,29,0.2)",
  color: "#fee2e2",
};

const metricsGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
  gap: "14px",
};

const metricCardStyle = {
  background: "linear-gradient(180deg, rgba(24,24,24,0.98), rgba(12,12,12,0.98))",
  border: "1px solid #2a2a2a",
  borderRadius: "18px",
  padding: "20px",
  transition: "transform 0.2s ease, box-shadow 0.2s ease",
};

const metricValueStyle = {
  fontSize: "34px",
  fontWeight: 900,
  lineHeight: 1,
  marginBottom: "10px",
};

const metricLabelStyle = {
  color: "var(--company-text-color)",
  fontSize: "13px",
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.08em",
  lineHeight: 1.5,
};
