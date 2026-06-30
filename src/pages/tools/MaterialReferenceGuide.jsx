import { useCallback, useEffect, useMemo, useState } from "react";

import AdminEditorPanel from "../../components/AdminEditorPanel";
import ToolPageLayout from "../../components/ToolPageLayout";
import ToolSectionCard from "../../components/ToolSectionCard";
import useOptionalAdminSession from "../../hooks/useOptionalAdminSession";
import {
  createMaterialReference,
  deleteMaterialReference,
  fetchMaterialReferenceGuide,
  updateMaterialReference,
} from "../../services/resourcesApi";

const materialFields = [
  {
    name: "materialName",
    label: "Material Name",
    placeholder: "Enter material name",
  },
  {
    name: "category",
    label: "Category",
    placeholder: "Enter material category",
  },
  {
    name: "description",
    label: "Description",
    type: "textarea",
    placeholder: "Describe the material",
    fullWidth: true,
  },
  {
    name: "notes",
    label: "Notes",
    type: "textarea",
    placeholder: "Add internal notes",
    fullWidth: true,
  },
];

function buildMaterialSearchText(item) {
  return [item.materialName, item.category, item.description, item.notes]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export default function MaterialReferenceGuide() {
  const { isAdmin, adminName } = useOptionalAdminSession();
  const [items, setItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await fetchMaterialReferenceGuide();
      setItems(Array.isArray(response?.items) ? response.items : []);
    } catch (error) {
      setErrorMessage(
        error.message || "Unable to load the material reference guide.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;

    fetchMaterialReferenceGuide()
      .then((response) => {
        if (!isCancelled) {
          setItems(Array.isArray(response?.items) ? response.items : []);
        }
      })
      .catch((error) => {
        if (!isCancelled) {
          setErrorMessage(
            error.message || "Unable to load the material reference guide.",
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

  const categoryOptions = useMemo(() => {
    return Array.from(new Set(items.map((item) => item.category).filter(Boolean)));
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (categoryFilter && item.category !== categoryFilter) {
        return false;
      }

      if (
        searchQuery.trim() &&
        !buildMaterialSearchText(item).includes(searchQuery.trim().toLowerCase())
      ) {
        return false;
      }

      return true;
    });
  }, [categoryFilter, items, searchQuery]);

  async function handleCreate(payload) {
    const response = await createMaterialReference(payload);
    await loadItems();
    return response;
  }

  async function handleUpdate(itemId, payload) {
    const response = await updateMaterialReference(itemId, payload);
    await loadItems();
    return response;
  }

  async function handleDelete(itemId) {
    const response = await deleteMaterialReference(itemId);
    await loadItems();
    return response;
  }

  return (
    <>
      <ToolPageLayout
        eyebrow="Material Reference Guide"
        title="Build a searchable internal material lookup"
        description="Store material names, categories, descriptions, and internal notes so employees can find reference information in one place."
        isAdmin={isAdmin}
        adminName={adminName}
      />

      <ToolSectionCard
        eyebrow="Material Search"
        title="Find saved material references"
        description="Search by material name, category, description, or notes and optionally narrow by category."
      >
        <div style={controlsGridStyle}>
          <label style={{ ...fieldStyle, gridColumn: "1 / -1" }}>
            <span style={fieldLabelStyle}>Search</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              style={inputStyle}
              placeholder="Search by name, category, description, or notes"
            />
          </label>

          <label style={fieldStyle}>
            <span style={fieldLabelStyle}>Category</span>
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              style={inputStyle}
            >
              <option value="">All Categories</option>
              {categoryOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <div style={summaryCardStyle}>
            Showing {filteredItems.length} of {items.length} saved material
            {items.length === 1 ? "" : "s"}.
          </div>
        </div>
      </ToolSectionCard>

      <ToolSectionCard
        eyebrow="Reference Library"
        title="Material entries"
        description="Saved materials appear here as cards for quick review."
      >
        {isLoading ? (
          <div style={emptyStateStyle}>Loading material references...</div>
        ) : errorMessage ? (
          <div style={errorBannerStyle}>{errorMessage}</div>
        ) : filteredItems.length ? (
          <div style={cardGridStyle}>
            {filteredItems.map((item) => (
              <article key={item.id} style={materialCardStyle}>
                <div style={materialHeaderStyle}>
                  <h4 style={materialTitleStyle}>
                    {item.materialName || "Unnamed Material"}
                  </h4>
                  <span style={categoryPillStyle}>
                    {item.category || "Category Not Set"}
                  </span>
                </div>

                <p style={materialDescriptionStyle}>
                  {item.description || "No description saved yet."}
                </p>

                <div style={notesBlockStyle}>
                  <div style={notesLabelStyle}>Notes</div>
                  <div style={notesValueStyle}>{item.notes || "No notes saved."}</div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div style={emptyStateStyle}>
            No material references match the current search filters.
          </div>
        )}
      </ToolSectionCard>

      {isAdmin ? (
        <AdminEditorPanel
          title="Manage Material References"
          description="Add, edit, or remove material guide entries for future shop and engineering reference."
          fields={materialFields}
          items={items}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          getItemTitle={(item) => item.materialName || "Unnamed Material"}
          getItemMeta={(item) => item.category || "Category not set"}
          getItemSummary={(item) =>
            [item.description, item.notes].filter(Boolean).join("\n\n") ||
            "No description or notes saved."
          }
          emptyMessage="No material references have been saved yet."
          createLabel="Add Material"
          updateLabel="Save Material"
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

const materialCardStyle = {
  background: "rgba(18,18,18,0.98)",
  border: "1px solid #2a2a2a",
  borderRadius: "20px",
  padding: "20px",
  display: "grid",
  gap: "14px",
};

const materialHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: "10px",
  flexWrap: "wrap",
  alignItems: "center",
};

const materialTitleStyle = {
  margin: 0,
  color: "#fff",
  fontSize: "22px",
};

const categoryPillStyle = {
  background: "rgba(250,204,21,0.12)",
  border: "1px solid rgba(250,204,21,0.18)",
  color: "#fde68a",
  borderRadius: "999px",
  padding: "7px 12px",
  fontSize: "12px",
  fontWeight: 700,
};

const materialDescriptionStyle = {
  margin: 0,
  color: "#d4d4d4",
  fontSize: "15px",
  lineHeight: 1.7,
};

const notesBlockStyle = {
  background: "#111111",
  border: "1px solid #242424",
  borderRadius: "16px",
  padding: "14px",
};

const notesLabelStyle = {
  color: "#9ca3af",
  fontSize: "12px",
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  marginBottom: "8px",
};

const notesValueStyle = {
  color: "#f3f4f6",
  fontSize: "15px",
  lineHeight: 1.7,
  whiteSpace: "pre-wrap",
};
