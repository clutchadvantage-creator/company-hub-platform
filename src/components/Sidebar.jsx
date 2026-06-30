import { NavLink } from "react-router-dom";
import useOptionalAdminSession from "../hooks/useOptionalAdminSession";
import { useCompanyProfile } from "../hooks/useCompanyProfile";

export default function Sidebar() {
  const { currentProfile } = useCompanyProfile();
  const { isAdmin } = useOptionalAdminSession();
  const navItems = [
    { label: "Dashboard", path: "/" },
    { label: "Documents", path: "/documents" },
    { label: "Tools", path: "/tools" },
    { label: "Admin", path: "/admin" },
  ];

  if (isAdmin) {
    navItems.splice(3, 0, {
      label: "Settings",
      path: "/admin/settings",
    });
  }

  return (
    <aside
      style={{
        width: "260px",
        background: "var(--company-primary-color)",
        borderRight: "1px solid #2a2a2a",
        padding: "20px",
      }}
    >
      <div style={{ marginBottom: "20px", textAlign: "center" }}>
        {currentProfile.logoUrl ? (
          <img
            src={currentProfile.logoUrl}
            alt={`${currentProfile.companyName} logo`}
            style={{
              width: "160px",
              height: "auto",
              display: "block",
              marginInline: "auto",
              marginBottom: "14px",
              objectFit: "contain",
            }}
          />
        ) : (
          <div style={brandFallbackStyle}>
            <div style={brandFallbackCompanyStyle}>
              {currentProfile.companyName || "Company Hub"}
            </div>
            <div style={brandFallbackAppStyle}>
              {currentProfile.appName || "Internal Hub"}
            </div>
          </div>
        )}

        <div
          style={{
            width: "100%",
            height: "2px",
            background: "var(--company-warning-color)",
            borderRadius: "999px",
          }}
        />
      </div>

      {navItems.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          data-ui-button="true"
          style={({ isActive }) => ({
            display: "block",
            padding: "12px",
            borderRadius: "8px",
            marginBottom: "8px",
            background: isActive
              ? "color-mix(in srgb, var(--company-accent-color) 88%, black 12%)"
              : "#1a1a1a",
            color: isActive
              ? "var(--company-secondary-color)"
              : "var(--company-text-color)",
            border: isActive
              ? "1px solid var(--company-accent-color)"
              : "1px solid #2a2a2a",
            transition: "all 0.2s ease",
          })}
        >
          {item.label}
        </NavLink>
      ))}
    </aside>
  );
}

const brandFallbackStyle = {
  display: "grid",
  gap: "6px",
  marginBottom: "14px",
};

const brandFallbackCompanyStyle = {
  color: "var(--company-warning-color)",
  fontSize: "13px",
  fontWeight: 800,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
};

const brandFallbackAppStyle = {
  color: "var(--company-text-color)",
  fontSize: "24px",
  fontWeight: 800,
  lineHeight: 1.2,
};
