import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useCompanyProfile } from "../hooks/useCompanyProfile";
import { buildApiUrl } from "../services/apiConfig";

const HEALTH_CHECK_URL = buildApiUrl("/api/health");
const HEALTH_CHECK_INTERVAL_MS = 30000;

export default function Topbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentProfile } = useCompanyProfile();
  const [serviceStatus, setServiceStatus] = useState("checking");

  useEffect(() => {
    let isActive = true;

    async function checkServices() {
      try {
        const response = await fetch(HEALTH_CHECK_URL, {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Health check failed.");
        }

        const responseBody = await response.json();

        if (isActive) {
          setServiceStatus(responseBody?.status === "ok" ? "connected" : "disconnected");
        }
      } catch {
        if (isActive) {
          setServiceStatus("disconnected");
        }
      }
    }

    checkServices();
    const intervalId = window.setInterval(checkServices, HEALTH_CHECK_INTERVAL_MS);

    return () => {
      isActive = false;
      window.clearInterval(intervalId);
    };
  }, []);

  const showDashboardQuickActions = location.pathname === "/";
  const isConnected = serviceStatus === "connected";
  const isChecking = serviceStatus === "checking";

  const dashboardQuickActions = [
    {
      label: "Injury Incident",
      formId: "employee-injury-report",
      variant: "primary",
    },
    {
      label: "Message Admin",
      formId: "message-to-management",
      variant: "secondary",
    },
    {
      label: "Maintenance",
      formId: "maintenance-request",
      variant: "secondary",
    },
  ];

  const handleOpenDocumentsForm = (formId) => {
    navigate(`/documents?form=${encodeURIComponent(formId)}`);
  };

  return (
    <header
      style={{
        padding: "20px 24px",
        borderBottom: "1px solid #2a2a2a",
        background: "var(--company-primary-color)",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "16px",
        flexWrap: "wrap",
      }}
    >
      <div>
        <p
          style={{
            margin: 0,
            color: "var(--company-accent-color)",
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
          }}
        >
          {currentProfile.companyName || "Company Hub"}
        </p>

        <h1
          style={{
            margin: "6px 0 0",
            color: "var(--company-text-color)",
          }}
        >
          {currentProfile.appName || "Internal Hub"}
        </h1>

        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            marginTop: "10px",
            color: isChecking ? "#facc15" : isConnected ? "#4ade80" : "#f87171",
            fontSize: "14px",
            fontWeight: 700,
          }}
        >
          <span
            style={{
              width: "10px",
              height: "10px",
              borderRadius: "999px",
              background: isChecking ? "#facc15" : isConnected ? "#4ade80" : "#ef4444",
              boxShadow: isChecking
                ? "0 0 10px rgba(250,204,21,0.45)"
                : isConnected
                  ? "0 0 10px rgba(74,222,128,0.45)"
                  : "0 0 10px rgba(239,68,68,0.45)",
            }}
          />
          <span>
            Services:{" "}
            {isChecking ? "Checking..." : isConnected ? "Connected" : "Disconnected"}
          </span>
        </div>

        <div
          style={{
            width: "375px",
            maxWidth: "100%",
            height: "3px",
            background: "var(--company-accent-color)",
            marginTop: "12px",
            borderRadius: "999px",
          }}
        />
      </div>

      {showDashboardQuickActions ? (
        <div style={quickActionsWrapStyle}>
          {dashboardQuickActions.map((action) => (
            <button
              key={action.formId}
              type="button"
              onClick={() => handleOpenDocumentsForm(action.formId)}
              style={{
                ...topbarActionButtonStyle,
                ...(action.variant === "primary"
                  ? topbarPrimaryActionButtonStyle
                  : topbarSecondaryActionButtonStyle),
              }}
            >
              {action.label}
            </button>
          ))}
        </div>
      ) : null}
    </header>
  );
}

const quickActionsWrapStyle = {
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "flex-end",
  gap: "12px",
};

const topbarActionButtonStyle = {
  color: "#fff",
  borderRadius: "14px",
  padding: "14px 18px",
  fontSize: "15px",
  fontWeight: 800,
  cursor: "pointer",
  whiteSpace: "nowrap",
};

const topbarPrimaryActionButtonStyle = {
  background:
    "linear-gradient(135deg, color-mix(in srgb, var(--company-accent-color) 90%, black 10%), color-mix(in srgb, var(--company-accent-color) 55%, black 45%))",
  border: "1px solid var(--company-accent-color)",
  boxShadow: "0 16px 32px rgba(127, 29, 29, 0.24)",
};

const topbarSecondaryActionButtonStyle = {
  background: "linear-gradient(135deg, #3f0f0f, #171717)",
  border: "1px solid color-mix(in srgb, var(--company-warning-color) 28%, transparent)",
  boxShadow: "0 16px 32px rgba(0, 0, 0, 0.22)",
};
