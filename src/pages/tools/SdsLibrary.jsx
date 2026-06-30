import { useCallback, useEffect, useMemo, useState } from "react";

import ToolPageLayout from "../../components/ToolPageLayout";
import ToolSectionCard from "../../components/ToolSectionCard";
import useOptionalAdminSession from "../../hooks/useOptionalAdminSession";
import {
  deleteSdsEntry,
  fetchSdsLibrary,
  updateSdsEntry,
  uploadSdsDocument,
} from "../../services/resourcesApi";

function formatDate(value) {
  if (!value) {
    return "Not available";
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsedDate);
}

function buildSearchText(item) {
  return [
    item.productName,
    item.manufacturer,
    item.category,
    item.originalFileName,
    item.filePath,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export default function SdsLibrary() {
  const { isAdmin, adminName } = useOptionalAdminSession();
  const [items, setItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [manufacturerFilter, setManufacturerFilter] = useState("");
  const [productFilter, setProductFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [editingId, setEditingId] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [draft, setDraft] = useState({
    productName: "",
    manufacturer: "",
    category: "",
  });

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await fetchSdsLibrary();
      setItems(Array.isArray(response?.items) ? response.items : []);
    } catch (error) {
      setErrorMessage(error.message || "Unable to load the SDS library.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;

    fetchSdsLibrary()
      .then((response) => {
        if (!isCancelled) {
          setItems(Array.isArray(response?.items) ? response.items : []);
        }
      })
      .catch((error) => {
        if (!isCancelled) {
          setErrorMessage(error.message || "Unable to load the SDS library.");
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

  useEffect(() => {
    if (!feedback) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setFeedback(null);
    }, 4500);

    return () => window.clearTimeout(timeoutId);
  }, [feedback]);

  const manufacturerOptions = useMemo(() => {
    return Array.from(
      new Set(items.map((item) => item.manufacturer).filter(Boolean)),
    );
  }, [items]);

  const productOptions = useMemo(() => {
    return Array.from(
      new Set(items.map((item) => item.productName).filter(Boolean)),
    );
  }, [items]);

  const categoryOptions = useMemo(() => {
    return Array.from(
      new Set(items.map((item) => item.category).filter(Boolean)),
    );
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (manufacturerFilter && item.manufacturer !== manufacturerFilter) {
        return false;
      }

      if (productFilter && item.productName !== productFilter) {
        return false;
      }

      if (categoryFilter && item.category !== categoryFilter) {
        return false;
      }

      if (
        searchQuery.trim() &&
        !buildSearchText(item).includes(searchQuery.trim().toLowerCase())
      ) {
        return false;
      }

      return true;
    });
  }, [categoryFilter, items, manufacturerFilter, productFilter, searchQuery]);

  function resetForm() {
    setDraft({
      productName: "",
      manufacturer: "",
      category: "",
    });
    setSelectedFile(null);
    setEditingId("");
  }

  function handleEdit(item) {
    setDraft({
      productName: item.productName || "",
      manufacturer: item.manufacturer || "",
      category: item.category || "",
    });
    setSelectedFile(null);
    setEditingId(item.id);
    setFeedback(null);
  }

  async function handleDelete(item) {
    const shouldDelete = window.confirm(
      `Delete the SDS entry for ${item.productName || "this document"}?`,
    );

    if (!shouldDelete) {
      return;
    }

    setIsSaving(true);
    setFeedback(null);

    try {
      const response = await deleteSdsEntry(item.id);
      await loadItems();

      if (editingId === item.id) {
        resetForm();
      }

      setFeedback({
        type: "success",
        text: response.message || "SDS entry deleted successfully.",
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error.message || "Unable to delete the SDS entry right now.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!draft.productName.trim()) {
      setFeedback({
        type: "error",
        text: "Product name is required before saving the SDS entry.",
      });
      return;
    }

    if (!editingId && !selectedFile) {
      setFeedback({
        type: "error",
        text: "Select a PDF file before uploading a new SDS entry.",
      });
      return;
    }

    setIsSaving(true);
    setFeedback(null);

    try {
      const response = editingId
        ? await updateSdsEntry(editingId, draft)
        : await uploadSdsDocument({
            ...draft,
            file: selectedFile,
          });

      await loadItems();
      resetForm();
      setFeedback({
        type: "success",
        text:
          response.message ||
          (editingId
            ? "SDS entry updated successfully."
            : "SDS uploaded successfully."),
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error.message || "Unable to save the SDS entry right now.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <ToolPageLayout
        eyebrow="SDS Library"
        title="Search and store safety data sheets"
        description="Employees can search by product, manufacturer, and category while admins can upload PDF-based SDS records to local server storage."
        isAdmin={isAdmin}
        adminName={adminName}
      />

      <ToolSectionCard
        eyebrow="Library Filters"
        title="Find the right SDS fast"
        description="Use the search box and quick filters to narrow the library to the exact document you need."
      >
        <div style={controlsGridStyle}>
          <label style={{ ...fieldStyle, gridColumn: "1 / -1" }}>
            <span style={fieldLabelStyle}>Search</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              style={inputStyle}
              placeholder="Search by product, manufacturer, category, or file name"
            />
          </label>

          <label style={fieldStyle}>
            <span style={fieldLabelStyle}>Manufacturer</span>
            <select
              value={manufacturerFilter}
              onChange={(event) => setManufacturerFilter(event.target.value)}
              style={inputStyle}
            >
              <option value="">All Manufacturers</option>
              {manufacturerOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label style={fieldStyle}>
            <span style={fieldLabelStyle}>Product</span>
            <select
              value={productFilter}
              onChange={(event) => setProductFilter(event.target.value)}
              style={inputStyle}
            >
              <option value="">All Products</option>
              {productOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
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
            Showing {filteredItems.length} of {items.length} SDS record
            {items.length === 1 ? "" : "s"}.
          </div>
        </div>
      </ToolSectionCard>

      {isAdmin ? (
        <ToolSectionCard
          eyebrow="Admin Upload"
          title="Upload and manage SDS records"
          description="Add a new PDF-backed SDS record or edit the metadata on an existing item. Files are stored locally on the server."
        >
          {feedback ? (
            <div
              style={{
                ...feedbackStyle,
                ...(feedback.type === "error"
                  ? errorFeedbackStyle
                  : successFeedbackStyle),
              }}
            >
              {feedback.text}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} style={adminFormStyle}>
            <div style={controlsGridStyle}>
              <label style={fieldStyle}>
                <span style={fieldLabelStyle}>Product Name</span>
                <input
                  type="text"
                  value={draft.productName}
                  onChange={(event) =>
                    setDraft((currentDraft) => ({
                      ...currentDraft,
                      productName: event.target.value,
                    }))
                  }
                  style={inputStyle}
                  placeholder="Enter product name"
                />
              </label>

              <label style={fieldStyle}>
                <span style={fieldLabelStyle}>Manufacturer</span>
                <input
                  type="text"
                  value={draft.manufacturer}
                  onChange={(event) =>
                    setDraft((currentDraft) => ({
                      ...currentDraft,
                      manufacturer: event.target.value,
                    }))
                  }
                  style={inputStyle}
                  placeholder="Enter manufacturer"
                />
              </label>

              <label style={fieldStyle}>
                <span style={fieldLabelStyle}>Category</span>
                <input
                  type="text"
                  value={draft.category}
                  onChange={(event) =>
                    setDraft((currentDraft) => ({
                      ...currentDraft,
                      category: event.target.value,
                    }))
                  }
                  style={inputStyle}
                  placeholder="Example: Chemical, Cleaning, Welding"
                />
              </label>

              <label style={fieldStyle}>
                <span style={fieldLabelStyle}>
                  PDF File {editingId ? "(optional while editing metadata)" : ""}
                </span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(event) =>
                    setSelectedFile(event.target.files?.[0] || null)
                  }
                  style={fileInputStyle}
                />
              </label>
            </div>

            <div style={actionsWrapStyle}>
              {editingId ? (
                <button
                  type="button"
                  style={secondaryButtonStyle}
                  onClick={resetForm}
                  disabled={isSaving}
                >
                  Cancel Edit
                </button>
              ) : null}

              <button type="submit" style={primaryButtonStyle} disabled={isSaving}>
                {isSaving
                  ? "Saving..."
                  : editingId
                    ? "Save Metadata"
                    : "Upload SDS"}
              </button>
            </div>
          </form>
        </ToolSectionCard>
      ) : null}

      <ToolSectionCard
        eyebrow="Saved Documents"
        title="SDS records"
        description="Open documents in-browser, download them locally, or review metadata that admins have uploaded into the library."
      >
        {isLoading ? (
          <div style={emptyStateStyle}>Loading SDS records...</div>
        ) : errorMessage ? (
          <div style={{ ...feedbackStyle, ...errorFeedbackStyle }}>{errorMessage}</div>
        ) : filteredItems.length ? (
          <div style={resultsGridStyle}>
            {filteredItems.map((item) => (
              <article key={item.id} style={resultCardStyle}>
                <div style={resultHeaderStyle}>
                  <span style={iconPillStyle}>PDF</span>
                  <span style={metaTextStyle}>{formatDate(item.uploadDate)}</span>
                </div>

                <h4 style={resultTitleStyle}>{item.productName || "Unnamed Product"}</h4>
                <p style={resultCopyStyle}>
                  {item.manufacturer || "Manufacturer not set"}
                </p>

                <div style={tagWrapStyle}>
                  <span style={tagStyle}>{item.category || "Uncategorized"}</span>
                  <span style={tagStyle}>
                    {item.originalFileName || "PDF File"}
                  </span>
                </div>

                <div style={resultActionsStyle}>
                  <a
                    href={item.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    data-ui-button="true"
                    style={primaryLinkStyle}
                  >
                    View PDF
                  </a>

                  <a
                    href={item.fileUrl}
                    download={item.originalFileName || true}
                    data-ui-button="true"
                    style={secondaryLinkStyle}
                  >
                    Download PDF
                  </a>
                </div>

                {isAdmin ? (
                  <div style={resultActionsStyle}>
                    <button
                      type="button"
                      style={secondaryButtonStyle}
                      onClick={() => handleEdit(item)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      style={dangerButtonStyle}
                      onClick={() => handleDelete(item)}
                    >
                      Delete
                    </button>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <div style={emptyStateStyle}>
            No SDS documents match the current filters.
          </div>
        )}
      </ToolSectionCard>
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

const fileInputStyle = {
  ...inputStyle,
  padding: "11px 14px",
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

const adminFormStyle = {
  display: "grid",
  gap: "18px",
};

const actionsWrapStyle = {
  display: "flex",
  justifyContent: "flex-end",
  gap: "12px",
  flexWrap: "wrap",
};

const primaryButtonStyle = {
  background: "var(--company-primary-color)",
  color: "var(--company-secondary-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 800,
  cursor: "pointer",
};

const secondaryButtonStyle = {
  background: "#171717",
  color: "#fff",
  border: "1px solid #2a2a2a",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 700,
  cursor: "pointer",
};

const dangerButtonStyle = {
  background: "transparent",
  color: "#fca5a5",
  border: "1px solid rgba(239,68,68,0.28)",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 700,
  cursor: "pointer",
};

const feedbackStyle = {
  borderRadius: "16px",
  padding: "14px 16px",
  fontWeight: 700,
  marginBottom: "18px",
};

const successFeedbackStyle = {
  background: "rgba(20,83,45,0.28)",
  border: "1px solid rgba(34,197,94,0.24)",
  color: "#ecfdf5",
};

const errorFeedbackStyle = {
  background: "rgba(127,29,29,0.22)",
  border: "1px solid rgba(239,68,68,0.24)",
  color: "#fecaca",
};

const emptyStateStyle = {
  background: "#111111",
  border: "1px dashed #3a3a3a",
  borderRadius: "18px",
  padding: "20px",
  color: "#bdbdbd",
  textAlign: "center",
};

const resultsGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "16px",
};

const resultCardStyle = {
  background: "rgba(18,18,18,0.98)",
  border: "1px solid #2a2a2a",
  borderRadius: "20px",
  padding: "20px",
  display: "grid",
  gap: "14px",
};

const resultHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: "10px",
  flexWrap: "wrap",
  alignItems: "center",
};

const iconPillStyle = {
  background: "rgba(220,38,38,0.14)",
  border: "1px solid rgba(220,38,38,0.24)",
  color: "#fca5a5",
  borderRadius: "999px",
  padding: "6px 10px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
};

const metaTextStyle = {
  color: "#d4d4d4",
  fontSize: "13px",
  fontWeight: 700,
};

const resultTitleStyle = {
  margin: 0,
  color: "#fff",
  fontSize: "22px",
};

const resultCopyStyle = {
  margin: 0,
  color: "#d4d4d4",
  fontSize: "15px",
  lineHeight: 1.7,
};

const tagWrapStyle = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
};

const tagStyle = {
  background: "rgba(250,204,21,0.12)",
  border: "1px solid rgba(250,204,21,0.18)",
  color: "#fde68a",
  borderRadius: "999px",
  padding: "7px 12px",
  fontSize: "12px",
  fontWeight: 700,
};

const resultActionsStyle = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
};

const primaryLinkStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "var(--company-primary-color)",
  color: "var(--company-secondary-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 800,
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
