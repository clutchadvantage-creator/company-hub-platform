import { useEffect, useState } from "react";

import ToolSectionCard from "./ToolSectionCard";
import useOptionalAdminSession from "../hooks/useOptionalAdminSession";

function buildInitialValues(fields) {
  return fields.reduce((values, field) => {
    values[field.name] = field.defaultValue ?? "";
    return values;
  }, {});
}

function buildValuesFromItem(fields, item) {
  return fields.reduce((values, field) => {
    values[field.name] = item?.[field.name] ?? field.defaultValue ?? "";
    return values;
  }, {});
}

export default function AdminEditorPanel({
  title,
  description,
  fields,
  items,
  onCreate,
  onUpdate,
  onDelete,
  getItemTitle,
  getItemMeta,
  getItemSummary,
  emptyMessage,
  createLabel = "Add Entry",
  updateLabel = "Save Changes",
}) {
  const { isAdmin } = useOptionalAdminSession();
  const [draft, setDraft] = useState(() => buildInitialValues(fields));
  const [editingId, setEditingId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!feedback) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setFeedback(null);
    }, 4500);

    return () => window.clearTimeout(timeoutId);
  }, [feedback]);

  function handleChange(fieldName, value) {
    setDraft((currentDraft) => ({
      ...currentDraft,
      [fieldName]: value,
    }));
  }

  function resetEditor() {
    setDraft(buildInitialValues(fields));
    setEditingId("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSaving(true);
    setFeedback(null);

    try {
      const response = editingId
        ? await onUpdate(editingId, draft)
        : await onCreate(draft);

      resetEditor();
      setFeedback({
        type: "success",
        text:
          response?.message ||
          (editingId
            ? "Entry updated successfully."
            : "Entry added successfully."),
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error.message || "Unable to save this entry right now.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(item) {
    const itemTitle = getItemTitle(item);
    const shouldDelete = window.confirm(
      `Delete ${itemTitle || "this entry"} from the saved records?`,
    );

    if (!shouldDelete) {
      return;
    }

    setIsSaving(true);
    setFeedback(null);

    try {
      const response = await onDelete(item.id);

      if (editingId === item.id) {
        resetEditor();
      }

      setFeedback({
        type: "success",
        text: response?.message || "Entry deleted successfully.",
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error.message || "Unable to delete this entry right now.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  function handleEdit(item) {
    setDraft(buildValuesFromItem(fields, item));
    setEditingId(item.id);
    setFeedback(null);
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <ToolSectionCard
      eyebrow="Admin Management"
      title={title}
      description={description}
    >
      {feedback ? (
        <div
          style={{
            ...feedbackStyle,
            ...(feedback.type === "error" ? errorFeedbackStyle : successFeedbackStyle),
          }}
        >
          {feedback.text}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} style={formStyle}>
        <div style={fieldsGridStyle}>
          {fields.map((field) => (
            <label
              key={field.name}
              style={{
                ...fieldWrapStyle,
                gridColumn: field.fullWidth ? "1 / -1" : "auto",
              }}
            >
              <span style={fieldLabelStyle}>{field.label}</span>

              {field.type === "textarea" ? (
                <textarea
                  rows={field.rows ?? 4}
                  value={draft[field.name] ?? ""}
                  onChange={(event) =>
                    handleChange(field.name, event.target.value)
                  }
                  style={inputStyle}
                  placeholder={field.placeholder}
                />
              ) : field.type === "select" ? (
                <select
                  value={draft[field.name] ?? ""}
                  onChange={(event) =>
                    handleChange(field.name, event.target.value)
                  }
                  style={inputStyle}
                >
                  <option value="">{field.placeholder || "Select an option"}</option>
                  {field.options?.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={field.type || "text"}
                  value={draft[field.name] ?? ""}
                  onChange={(event) =>
                    handleChange(field.name, event.target.value)
                  }
                  style={inputStyle}
                  placeholder={field.placeholder}
                />
              )}
            </label>
          ))}
        </div>

        <div style={actionsWrapStyle}>
          {editingId ? (
            <button
              type="button"
              style={secondaryButtonStyle}
              onClick={resetEditor}
              disabled={isSaving}
            >
              Cancel Edit
            </button>
          ) : null}

          <button type="submit" style={primaryButtonStyle} disabled={isSaving}>
            {isSaving
              ? "Saving..."
              : editingId
                ? updateLabel
                : createLabel}
          </button>
        </div>
      </form>

      <div style={savedListStyle}>
        {items.length ? (
          items.map((item) => (
            <article key={item.id} style={savedItemCardStyle}>
              <div style={savedItemBodyStyle}>
                <div style={savedItemTitleStyle}>{getItemTitle(item)}</div>

                {getItemMeta ? (
                  <div style={savedItemMetaStyle}>{getItemMeta(item)}</div>
                ) : null}

                {getItemSummary ? (
                  <div style={savedItemSummaryStyle}>{getItemSummary(item)}</div>
                ) : null}
              </div>

              <div style={savedItemActionsStyle}>
                <button
                  type="button"
                  style={secondaryButtonStyle}
                  onClick={() => handleEdit(item)}
                  disabled={isSaving}
                >
                  Edit
                </button>

                <button
                  type="button"
                  style={deleteButtonStyle}
                  onClick={() => handleDelete(item)}
                  disabled={isSaving}
                >
                  Delete
                </button>
              </div>
            </article>
          ))
        ) : (
          <div style={emptyStateStyle}>{emptyMessage}</div>
        )}
      </div>
    </ToolSectionCard>
  );
}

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

const formStyle = {
  display: "grid",
  gap: "18px",
};

const fieldsGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "16px",
};

const fieldWrapStyle = {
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

const deleteButtonStyle = {
  background: "transparent",
  color: "#fca5a5",
  border: "1px solid rgba(239,68,68,0.28)",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 700,
  cursor: "pointer",
};

const savedListStyle = {
  display: "grid",
  gap: "14px",
  marginTop: "24px",
};

const savedItemCardStyle = {
  background: "rgba(18,18,18,0.98)",
  border: "1px solid #2a2a2a",
  borderRadius: "18px",
  padding: "18px",
  display: "flex",
  justifyContent: "space-between",
  gap: "16px",
  alignItems: "flex-start",
  flexWrap: "wrap",
};

const savedItemBodyStyle = {
  display: "grid",
  gap: "8px",
  maxWidth: "780px",
};

const savedItemTitleStyle = {
  color: "#fff",
  fontSize: "18px",
  fontWeight: 800,
};

const savedItemMetaStyle = {
  color: "#fde68a",
  fontSize: "13px",
  fontWeight: 700,
  lineHeight: 1.6,
};

const savedItemSummaryStyle = {
  color: "#d4d4d4",
  fontSize: "14px",
  lineHeight: 1.7,
  whiteSpace: "pre-wrap",
};

const savedItemActionsStyle = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
};

const emptyStateStyle = {
  background: "#111111",
  border: "1px dashed #3a3a3a",
  borderRadius: "18px",
  padding: "20px",
  color: "#bdbdbd",
  textAlign: "center",
};
