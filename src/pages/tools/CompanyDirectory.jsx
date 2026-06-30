import { useCallback, useEffect, useMemo, useState } from "react";

import AdminEditorPanel from "../../components/AdminEditorPanel";
import ToolPageLayout from "../../components/ToolPageLayout";
import ToolSectionCard from "../../components/ToolSectionCard";
import useOptionalAdminSession from "../../hooks/useOptionalAdminSession";
import {
  createCompanyDirectoryEntry,
  deleteCompanyDirectoryEntry,
  fetchCompanyDirectory,
  updateCompanyDirectoryEntry,
} from "../../services/resourcesApi";

const directoryFields = [
  {
    name: "name",
    label: "Name",
    placeholder: "Enter employee name",
  },
  {
    name: "department",
    label: "Department",
    placeholder: "Enter department",
  },
  {
    name: "position",
    label: "Position",
    placeholder: "Enter position or title",
  },
  {
    name: "extension",
    label: "Extension",
    placeholder: "Enter phone extension",
  },
  {
    name: "email",
    label: "Email",
    type: "email",
    placeholder: "Enter company email",
  },
  {
    name: "supervisor",
    label: "Supervisor",
    placeholder: "Enter supervisor name",
  },
];

function buildDirectorySearchText(item) {
  return [
    item.name,
    item.department,
    item.position,
    item.extension,
    item.email,
    item.supervisor,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export default function CompanyDirectory() {
  const { isAdmin, adminName } = useOptionalAdminSession();
  const [items, setItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await fetchCompanyDirectory();
      setItems(Array.isArray(response?.items) ? response.items : []);
    } catch (error) {
      setErrorMessage(error.message || "Unable to load the company directory.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;

    fetchCompanyDirectory()
      .then((response) => {
        if (!isCancelled) {
          setItems(Array.isArray(response?.items) ? response.items : []);
        }
      })
      .catch((error) => {
        if (!isCancelled) {
          setErrorMessage(error.message || "Unable to load the company directory.");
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

  const departmentOptions = useMemo(() => {
    return Array.from(new Set(items.map((item) => item.department).filter(Boolean)));
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (departmentFilter && item.department !== departmentFilter) {
        return false;
      }

      if (
        searchQuery.trim() &&
        !buildDirectorySearchText(item).includes(searchQuery.trim().toLowerCase())
      ) {
        return false;
      }

      return true;
    });
  }, [departmentFilter, items, searchQuery]);

  async function handleCreate(payload) {
    const response = await createCompanyDirectoryEntry(payload);
    await loadItems();
    return response;
  }

  async function handleUpdate(itemId, payload) {
    const response = await updateCompanyDirectoryEntry(itemId, payload);
    await loadItems();
    return response;
  }

  async function handleDelete(itemId) {
    const response = await deleteCompanyDirectoryEntry(itemId);
    await loadItems();
    return response;
  }

  return (
    <>
      <ToolPageLayout
        eyebrow="Company Directory"
        title="Quick contact lookup across the company"
        description="Search names, departments, supervisors, extensions, and emails without digging through printed lists or tribal knowledge."
        isAdmin={isAdmin}
        adminName={adminName}
      />

      <ToolSectionCard
        eyebrow="Directory Search"
        title="Find people and contact details"
        description="Use the search box and department filter to narrow down the directory quickly."
      >
        <div style={controlsGridStyle}>
          <label style={{ ...fieldStyle, gridColumn: "1 / -1" }}>
            <span style={fieldLabelStyle}>Search</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              style={inputStyle}
              placeholder="Search by name, department, position, extension, email, or supervisor"
            />
          </label>

          <label style={fieldStyle}>
            <span style={fieldLabelStyle}>Department</span>
            <select
              value={departmentFilter}
              onChange={(event) => setDepartmentFilter(event.target.value)}
              style={inputStyle}
            >
              <option value="">All Departments</option>
              {departmentOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <div style={summaryCardStyle}>
            Showing {filteredItems.length} of {items.length} saved contact
            {items.length === 1 ? "" : "s"}.
          </div>
        </div>
      </ToolSectionCard>

      <ToolSectionCard
        eyebrow="Contact Results"
        title="Directory entries"
        description="Every saved record is displayed here for quick internal lookup."
      >
        {isLoading ? (
          <div style={emptyStateStyle}>Loading company directory...</div>
        ) : errorMessage ? (
          <div style={errorBannerStyle}>{errorMessage}</div>
        ) : filteredItems.length ? (
          <div style={cardGridStyle}>
            {filteredItems.map((item) => (
              <article key={item.id} style={entryCardStyle}>
                <div style={entryHeaderStyle}>
                  <h4 style={entryTitleStyle}>{item.name || "Unnamed Contact"}</h4>
                  <span style={departmentPillStyle}>
                    {item.department || "Department not set"}
                  </span>
                </div>

                <div style={entryMetaStyle}>
                  {item.position || "Position not set"}
                </div>

                <div style={detailGridStyle}>
                  <div>
                    <div style={detailLabelStyle}>Extension</div>
                    <div style={detailValueStyle}>{item.extension || "Not set"}</div>
                  </div>

                  <div>
                    <div style={detailLabelStyle}>Email</div>
                    <div style={detailValueStyle}>{item.email || "Not set"}</div>
                  </div>

                  <div>
                    <div style={detailLabelStyle}>Supervisor</div>
                    <div style={detailValueStyle}>{item.supervisor || "Not set"}</div>
                  </div>
                </div>

                <div style={entryActionsStyle}>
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
            ))}
          </div>
        ) : (
          <div style={emptyStateStyle}>
            No directory entries match the current search filters.
          </div>
        )}
      </ToolSectionCard>

      {isAdmin ? (
        <AdminEditorPanel
          title="Manage Company Directory Entries"
          description="Add, edit, or remove contacts that employees can search on this page."
          fields={directoryFields}
          items={items}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          getItemTitle={(item) => item.name || "Unnamed Contact"}
          getItemMeta={(item) =>
            [item.department, item.position].filter(Boolean).join(" • ") ||
            "Department and position not set"
          }
          getItemSummary={(item) =>
            [item.extension && `Ext. ${item.extension}`, item.email, item.supervisor && `Supervisor: ${item.supervisor}`]
              .filter(Boolean)
              .join(" | ")
          }
          emptyMessage="No directory entries have been saved yet."
          createLabel="Add Directory Entry"
          updateLabel="Save Directory Entry"
        />
      ) : null}
    </>
  );
}

const controlsGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "16px",
  alignItems: "end",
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

const summaryCardStyle = {
  background: "rgba(18,18,18,0.98)",
  border: "1px solid #2a2a2a",
  borderRadius: "16px",
  padding: "16px",
  color: "#fde68a",
  fontWeight: 700,
  lineHeight: 1.6,
};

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

const departmentPillStyle = {
  background: "rgba(250,204,21,0.12)",
  border: "1px solid rgba(250,204,21,0.18)",
  color: "#fde68a",
  borderRadius: "999px",
  padding: "7px 12px",
  fontSize: "12px",
  fontWeight: 700,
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
