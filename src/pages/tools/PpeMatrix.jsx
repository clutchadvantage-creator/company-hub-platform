import { useCallback, useEffect, useMemo, useState } from "react";

import AdminEditorPanel from "../../components/AdminEditorPanel";
import ToolPageLayout from "../../components/ToolPageLayout";
import ToolSectionCard from "../../components/ToolSectionCard";
import useOptionalAdminSession from "../../hooks/useOptionalAdminSession";
import {
  createPpeMatrixEntry,
  deletePpeMatrixEntry,
  fetchPpeMatrix,
  updatePpeMatrixEntry,
} from "../../services/resourcesApi";

const ppeFields = [
  {
    name: "task",
    label: "Task",
    placeholder: "Enter task or work area",
  },
  {
    name: "requiredPPE",
    label: "Required PPE",
    placeholder: "Enter required PPE",
  },
  {
    name: "notes",
    label: "Notes",
    type: "textarea",
    placeholder: "Add clarifying notes",
    fullWidth: true,
  },
];

function buildPpeSearchText(item) {
  return [item.task, item.requiredPPE, item.notes]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export default function PpeMatrix() {
  const { isAdmin, adminName } = useOptionalAdminSession();
  const [items, setItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await fetchPpeMatrix();
      setItems(Array.isArray(response?.items) ? response.items : []);
    } catch (error) {
      setErrorMessage(error.message || "Unable to load the PPE matrix.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;

    fetchPpeMatrix()
      .then((response) => {
        if (!isCancelled) {
          setItems(Array.isArray(response?.items) ? response.items : []);
        }
      })
      .catch((error) => {
        if (!isCancelled) {
          setErrorMessage(error.message || "Unable to load the PPE matrix.");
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

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (
        searchQuery.trim() &&
        !buildPpeSearchText(item).includes(searchQuery.trim().toLowerCase())
      ) {
        return false;
      }

      return true;
    });
  }, [items, searchQuery]);

  async function handleCreate(payload) {
    const response = await createPpeMatrixEntry(payload);
    await loadItems();
    return response;
  }

  async function handleUpdate(itemId, payload) {
    const response = await updatePpeMatrixEntry(itemId, payload);
    await loadItems();
    return response;
  }

  async function handleDelete(itemId) {
    const response = await deletePpeMatrixEntry(itemId);
    await loadItems();
    return response;
  }

  return (
    <>
      <ToolPageLayout
        eyebrow="PPE Matrix"
        title="Look up PPE requirements by task"
        description="Use this page to publish task-based personal protective equipment expectations so employees can verify requirements quickly."
        isAdmin={isAdmin}
        adminName={adminName}
      />

      <ToolSectionCard
        eyebrow="Task Search"
        title="Search required PPE"
        description="Search task names, PPE requirements, or notes to narrow down the matrix."
      >
        <div style={controlsGridStyle}>
          <label style={{ ...fieldStyle, gridColumn: "1 / -1" }}>
            <span style={fieldLabelStyle}>Search</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              style={inputStyle}
              placeholder="Search by task, required PPE, or notes"
            />
          </label>

          <div style={summaryCardStyle}>
            Showing {filteredItems.length} of {items.length} saved PPE row
            {items.length === 1 ? "" : "s"}.
          </div>
        </div>
      </ToolSectionCard>

      <ToolSectionCard
        eyebrow="Table View"
        title="PPE matrix entries"
        description="Review the saved matrix in a simple table designed for fast shop-floor reference."
      >
        {isLoading ? (
          <div style={emptyStateStyle}>Loading PPE matrix...</div>
        ) : errorMessage ? (
          <div style={errorBannerStyle}>{errorMessage}</div>
        ) : filteredItems.length ? (
          <div style={tableWrapStyle}>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th style={tableHeadStyle}>Task</th>
                  <th style={tableHeadStyle}>Required PPE</th>
                  <th style={tableHeadStyle}>Notes</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => (
                  <tr key={item.id}>
                    <td style={tableCellStyle}>{item.task || "Not set"}</td>
                    <td style={tableCellStyle}>
                      {item.requiredPPE || "Not set"}
                    </td>
                    <td style={tableCellStyle}>{item.notes || "No notes"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={emptyStateStyle}>
            No PPE entries match the current search.
          </div>
        )}
      </ToolSectionCard>

      {isAdmin ? (
        <AdminEditorPanel
          title="Manage PPE Matrix Entries"
          description="Add, edit, or remove task-based PPE expectations for the matrix."
          fields={ppeFields}
          items={items}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          getItemTitle={(item) => item.task || "Unnamed Task"}
          getItemMeta={(item) => item.requiredPPE || "Required PPE not set"}
          getItemSummary={(item) => item.notes || "No notes saved for this task."}
          emptyMessage="No PPE matrix entries have been saved yet."
          createLabel="Add PPE Entry"
          updateLabel="Save PPE Entry"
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

const tableWrapStyle = {
  overflowX: "auto",
};

const tableStyle = {
  width: "100%",
  borderCollapse: "collapse",
  minWidth: "680px",
};

const tableHeadStyle = {
  textAlign: "left",
  color: "#fde68a",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  padding: "12px 14px",
  borderBottom: "1px solid #2a2a2a",
};

const tableCellStyle = {
  color: "#f3f4f6",
  padding: "14px",
  borderBottom: "1px solid #202020",
  lineHeight: 1.7,
  verticalAlign: "top",
};
