import { useEffect, useState } from "react";

import { AdminSessionContext } from "../context/adminSessionContext";
import { loginAdmin } from "../services/adminApi";
import {
  ADMIN_SESSION_INVALID_EVENT,
  clearAdminSession,
  getStoredAdminSession,
  saveAdminSession,
} from "../services/adminSession";

export default function AdminRouteGuard({ children }) {
  const [session, setSession] = useState(() => getStoredAdminSession());
  const [credentials, setCredentials] = useState({
    name: "",
    password: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    function handleInvalidSession() {
      setSession(null);
      setCredentials((currentCredentials) => ({
        ...currentCredentials,
        password: "",
      }));
      setErrorMessage("Your admin session ended. Sign in again to continue.");
    }

    window.addEventListener(ADMIN_SESSION_INVALID_EVENT, handleInvalidSession);

    return () => {
      window.removeEventListener(
        ADMIN_SESSION_INVALID_EVENT,
        handleInvalidSession,
      );
    };
  }, []);

  function updateCredential(fieldName, value) {
    setCredentials((currentCredentials) => ({
      ...currentCredentials,
      [fieldName]: value,
    }));
  }

  function signOut() {
    clearAdminSession();
    setSession(null);
    setCredentials((currentCredentials) => ({
      ...currentCredentials,
      password: "",
    }));
    setErrorMessage("");
  }

  function refreshSession(nextSession) {
    saveAdminSession(nextSession);
    setSession(nextSession);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const response = await loginAdmin(
        credentials.name.trim(),
        credentials.password,
      );

      saveAdminSession(response.session);
      setSession(response.session);
      setCredentials((currentCredentials) => ({
        ...currentCredentials,
        password: "",
      }));
    } catch (error) {
      setErrorMessage(error.message || "Unable to sign in right now.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const contextValue = session
    ? {
        session,
        adminName: session.adminName || "Admin",
        signOut,
        refreshSession,
      }
    : null;

  if (!session) {
    return (
      <section style={shellStyle}>
        <div style={panelStyle}>
          <p style={eyebrowStyle}>Admin Access</p>
          <h2 style={titleStyle}>Admin sign-in required</h2>
          <p style={copyStyle}>
            Enter your name and the current admin password to open the shared
            admin workspace, dashboard editor, and request inbox for this
            company hub.
          </p>

          <form onSubmit={handleSubmit} style={formStyle}>
            <label style={fieldStyle}>
              <span style={fieldLabelStyle}>Your Name</span>
              <input
                type="text"
                value={credentials.name}
                onChange={(event) =>
                  updateCredential("name", event.target.value)
                }
                style={inputStyle}
                placeholder="Example: Alex Cook"
                autoComplete="name"
              />
            </label>

            <label style={fieldStyle}>
              <span style={fieldLabelStyle}>Admin Password</span>
              <input
                type="password"
                value={credentials.password}
                onChange={(event) =>
                  updateCredential("password", event.target.value)
                }
                style={inputStyle}
                placeholder="Enter admin password"
                autoComplete="current-password"
              />
            </label>

            {errorMessage ? (
              <div style={errorBannerStyle}>{errorMessage}</div>
            ) : null}

            <button
              type="submit"
              style={primaryButtonStyle}
              disabled={isSubmitting}
            >
              {isSubmitting ? "Signing In..." : "Open Admin Workspace"}
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <AdminSessionContext.Provider value={contextValue}>
      {children}
    </AdminSessionContext.Provider>
  );
}

const shellStyle = {
  minHeight: "70vh",
  display: "grid",
  placeItems: "center",
};

const panelStyle = {
  width: "min(560px, 100%)",
  background:
    "linear-gradient(135deg, rgba(127,29,29,0.76), rgba(15,15,15,0.97) 58%, rgba(250,204,21,0.12))",
  border: "1px solid rgba(250,204,21,0.16)",
  borderRadius: "24px",
  padding: "28px",
  boxShadow: "0 24px 60px rgba(0, 0, 0, 0.28)",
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
  margin: "12px 0 10px",
  color: "var(--company-text-color)",
  fontSize: "clamp(30px, 4vw, 40px)",
  lineHeight: 1.08,
};

const copyStyle = {
  margin: 0,
  color: "#e5e7eb",
  lineHeight: 1.7,
  fontSize: "16px",
};

const formStyle = {
  display: "grid",
  gap: "16px",
  marginTop: "24px",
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

const errorBannerStyle = {
  background: "rgba(127,29,29,0.9)",
  border: "1px solid rgba(239,68,68,0.24)",
  color: "#fee2e2",
  borderRadius: "18px",
  padding: "14px 16px",
  fontWeight: 700,
};

const primaryButtonStyle = {
  background: "var(--company-primary-color)",
  color: "var(--company-secondary-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "16px",
  padding: "14px 18px",
  fontSize: "14px",
  fontWeight: 800,
  cursor: "pointer",
};
