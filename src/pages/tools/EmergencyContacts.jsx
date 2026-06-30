import { useCallback, useEffect, useState } from "react";

import AdminEditorPanel from "../../components/AdminEditorPanel";
import ToolPageLayout from "../../components/ToolPageLayout";
import ToolSectionCard from "../../components/ToolSectionCard";
import useOptionalAdminSession from "../../hooks/useOptionalAdminSession";
import {
  createToolEmergencyContact,
  deleteToolEmergencyContact,
  fetchToolEmergencyContacts,
  updateToolEmergencyContact,
} from "../../services/resourcesApi";

const emergencyContactFields = [
  {
    name: "contactName",
    label: "Contact Name",
    placeholder: "Enter contact name",
  },
  {
    name: "role",
    label: "Role",
    placeholder: "Enter role",
  },
  {
    name: "phone",
    label: "Phone",
    type: "tel",
    placeholder: "Enter phone number",
  },
  {
    name: "extension",
    label: "Extension",
    placeholder: "Enter extension",
  },
  {
    name: "email",
    label: "Email",
    type: "email",
    placeholder: "Enter email",
  },
  {
    name: "priorityLevel",
    label: "Priority Level",
    type: "select",
    placeholder: "Select priority",
    options: ["Critical", "High", "Medium", "Low"],
  },
];

function getPriorityTheme(priorityLevel) {
  if (priorityLevel === "Critical") {
    return {
      background: "rgba(127,29,29,0.24)",
      border: "rgba(239,68,68,0.28)",
      color: "#fecaca",
    };
  }

  if (priorityLevel === "High") {
    return {
      background: "rgba(124,45,18,0.26)",
      border: "rgba(249,115,22,0.26)",
      color: "#fdba74",
    };
  }

  if (priorityLevel === "Medium") {
    return {
      background: "rgba(250,204,21,0.12)",
      border: "rgba(250,204,21,0.18)",
      color: "#fde68a",
    };
  }

  return {
    background: "rgba(15,23,42,0.34)",
    border: "rgba(148,163,184,0.22)",
    color: "#cbd5e1",
  };
}

export default function EmergencyContacts() {
  const { isAdmin, adminName } = useOptionalAdminSession();
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await fetchToolEmergencyContacts();
      setItems(Array.isArray(response?.items) ? response.items : []);
    } catch (error) {
      setErrorMessage(error.message || "Unable to load emergency contacts.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;

    fetchToolEmergencyContacts()
      .then((response) => {
        if (!isCancelled) {
          setItems(Array.isArray(response?.items) ? response.items : []);
        }
      })
      .catch((error) => {
        if (!isCancelled) {
          setErrorMessage(error.message || "Unable to load emergency contacts.");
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

  async function handleCreate(payload) {
    const response = await createToolEmergencyContact(payload);
    await loadItems();
    return response;
  }

  async function handleUpdate(itemId, payload) {
    const response = await updateToolEmergencyContact(itemId, payload);
    await loadItems();
    return response;
  }

  async function handleDelete(itemId) {
    const response = await deleteToolEmergencyContact(itemId);
    await loadItems();
    return response;
  }

  return (
    <>
      <ToolPageLayout
        eyebrow="Emergency Contacts"
        title="Keep urgent contact information in one place"
        description="This page is built for high-visibility emergency contacts and key internal support contacts with clear priority labels."
        isAdmin={isAdmin}
        adminName={adminName}
      />

      <ToolSectionCard
        eyebrow="Contact List"
        title="Emergency and support contacts"
        description="Critical and high-priority contacts rise to the top based on the saved priority level, so the full contact list stays fast to scan without extra search controls."
      >
        {isLoading ? (
          <div style={emptyStateStyle}>Loading emergency contacts...</div>
        ) : errorMessage ? (
          <div style={errorBannerStyle}>{errorMessage}</div>
        ) : items.length ? (
          <div style={cardGridStyle}>
            {items.map((item) => {
              const priorityTheme = getPriorityTheme(item.priorityLevel);

              return (
                <article key={item.id} style={entryCardStyle}>
                  <div style={entryHeaderStyle}>
                    <h4 style={entryTitleStyle}>
                      {item.contactName || "Unnamed Contact"}
                    </h4>

                    <span
                      style={{
                        ...priorityPillStyle,
                        background: priorityTheme.background,
                        borderColor: priorityTheme.border,
                        color: priorityTheme.color,
                      }}
                    >
                      {item.priorityLevel || "Priority Not Set"}
                    </span>
                  </div>

                  <div style={entryMetaStyle}>{item.role || "Role not set"}</div>

                  <div style={detailGridStyle}>
                    <div>
                      <div style={detailLabelStyle}>Phone</div>
                      <div style={detailValueStyle}>{item.phone || "Not set"}</div>
                    </div>

                    <div>
                      <div style={detailLabelStyle}>Extension</div>
                      <div style={detailValueStyle}>{item.extension || "Not set"}</div>
                    </div>

                    <div>
                      <div style={detailLabelStyle}>Email</div>
                      <div style={detailValueStyle}>{item.email || "Not set"}</div>
                    </div>
                  </div>

                  <div style={entryActionsStyle}>
                    {item.phone ? (
                      <a
                        href={`tel:${item.phone}`}
                        data-ui-button="true"
                        style={secondaryLinkStyle}
                      >
                        Call
                      </a>
                    ) : null}

                    {item.email ? (
                      <a
                        href={`mailto:${item.email}`}
                        data-ui-button="true"
                        style={secondaryLinkStyle}
                      >
                        Email
                      </a>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div style={emptyStateStyle}>
            No emergency contacts have been saved yet.
          </div>
        )}
      </ToolSectionCard>

      {isAdmin ? (
        <AdminEditorPanel
          title="Manage Emergency Contacts"
          description="Add, edit, or remove urgent external and internal contacts from this tool."
          fields={emergencyContactFields}
          items={items}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          getItemTitle={(item) => item.contactName || "Unnamed Contact"}
          getItemMeta={(item) =>
            [item.priorityLevel, item.role].filter(Boolean).join(" • ") ||
            "Priority and role not set"
          }
          getItemSummary={(item) =>
            [item.phone, item.extension && `Ext. ${item.extension}`, item.email]
              .filter(Boolean)
              .join(" | ")
          }
          emptyMessage="No emergency contacts have been saved yet."
          createLabel="Add Contact"
          updateLabel="Save Contact"
        />
      ) : null}
    </>
  );
}

const errorBannerStyle = {
  background: "rgba(127,29,29,0.22)",
  border: "1px solid rgba(239,68,68,0.24)",
  color: "#fecaca",
  borderRadius: "16px",
  padding: "14px 16px",
  fontWeight: 700,
};

const emptyStateStyle = {
  background: "#111111",
  border: "1px dashed #3a3a3a",
  borderRadius: "18px",
  padding: "20px",
  color: "#bdbdbd",
  textAlign: "center",
};

const cardGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "16px",
};

const entryCardStyle = {
  background: "rgba(18,18,18,0.98)",
  border: "1px solid #2a2a2a",
  borderRadius: "20px",
  padding: "20px",
  display: "grid",
  gap: "14px",
};

const entryHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: "10px",
  flexWrap: "wrap",
  alignItems: "center",
};

const entryTitleStyle = {
  margin: 0,
  color: "#fff",
  fontSize: "22px",
};

const priorityPillStyle = {
  border: "1px solid transparent",
  borderRadius: "999px",
  padding: "7px 12px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const entryMetaStyle = {
  color: "#d4d4d4",
  fontSize: "15px",
  lineHeight: 1.7,
};

const detailGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
  gap: "12px",
};

const detailLabelStyle = {
  color: "#9ca3af",
  fontSize: "12px",
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  marginBottom: "6px",
};

const detailValueStyle = {
  color: "#f3f4f6",
  fontSize: "15px",
  lineHeight: 1.6,
};

const entryActionsStyle = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
};

const secondaryLinkStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#171717",
  color: "#fff",
  border: "1px solid #2a2a2a",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 700,
};
