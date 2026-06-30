import { useEffect, useMemo, useState } from "react";

import {
  fetchSubmissionById,
  REQUEST_STATUSES,
  updateSubmission,
} from "../services/formsApi";
import SignaturePadField from "./SignaturePadField";

function formatDate(value) {
  if (!value) {
    return "Not available";
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsedDate);
}

function formatFieldLabel(fieldName) {
  return fieldName
    .replace(/([A-Z])/g, " $1")
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (value) => value.toUpperCase());
}

function isImageDataUrl(value) {
  return typeof value === "string" && /^data:image\/[a-z0-9.+-]+;base64,/i.test(value);
}

function isSignatureFieldName(fieldName) {
  return String(fieldName || "").trim().toLowerCase().endsWith("signature");
}

function hasDisplayValue(value) {
  if (Array.isArray(value)) {
    return value.some((item) => hasDisplayValue(item));
  }

  if (value && typeof value === "object") {
    return Object.values(value).some((item) => hasDisplayValue(item));
  }

  return value !== "" && value !== null && value !== undefined;
}

function formatPrimitiveValue(value) {
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  return String(value);
}

function cloneEditableValue(value) {
  if (Array.isArray(value)) {
    return value.map((item) => cloneEditableValue(item));
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [
        key,
        cloneEditableValue(nestedValue),
      ]),
    );
  }

  return value;
}

function createEditablePayload(submission) {
  const editableData = cloneEditableValue(submission?.data ?? {});

  if (editableData && typeof editableData === "object") {
    delete editableData.formType;
  }

  return {
    formType: submission?.formType || "General Form",
    status: submission?.status || "New",
    acknowledged: Boolean(submission?.acknowledged),
    data: editableData,
  };
}

function setValueAtPath(value, path, nextValue) {
  if (!path.length) {
    return nextValue;
  }

  const [segment, ...remainingPath] = path;

  if (Array.isArray(value)) {
    return value.map((item, index) =>
      index === segment ? setValueAtPath(item, remainingPath, nextValue) : item,
    );
  }

  return {
    ...(value && typeof value === "object" ? value : {}),
    [segment]: setValueAtPath(value?.[segment], remainingPath, nextValue),
  };
}

function updateArrayAtPath(value, path, updater) {
  if (!path.length) {
    return updater(Array.isArray(value) ? value : []);
  }

  const [segment, ...remainingPath] = path;

  if (Array.isArray(value)) {
    return value.map((item, index) =>
      index === segment ? updateArrayAtPath(item, remainingPath, updater) : item,
    );
  }

  return {
    ...(value && typeof value === "object" ? value : {}),
    [segment]: updateArrayAtPath(value?.[segment], remainingPath, updater),
  };
}

function createEmptyValueFromTemplate(templateValue) {
  if (Array.isArray(templateValue)) {
    return [];
  }

  if (templateValue && typeof templateValue === "object") {
    return Object.fromEntries(
      Object.entries(templateValue).map(([key, nestedValue]) => [
        key,
        createEmptyValueFromTemplate(nestedValue),
      ]),
    );
  }

  if (typeof templateValue === "boolean") {
    return false;
  }

  if (typeof templateValue === "number") {
    return 0;
  }

  return "";
}

function isLikelyLongText(fieldName, value) {
  const normalizedFieldName = String(fieldName || "").toLowerCase();
  const longTextKeywords = [
    "reason",
    "description",
    "details",
    "message",
    "narrative",
    "statement",
    "address",
    "what happened",
    "action",
    "process",
    "alert",
    "concern",
  ];

  return (
    String(value || "").length > 80 ||
    String(value || "").includes("\n") ||
    longTextKeywords.some((keyword) => normalizedFieldName.includes(keyword))
  );
}

function getInputKind(fieldName, value) {
  const normalizedFieldName = String(fieldName || "").toLowerCase();
  const normalizedValue = typeof value === "string" ? value : "";

  if (isSignatureFieldName(normalizedFieldName) || isImageDataUrl(value)) {
    return "signature";
  }

  if (typeof value === "boolean") {
    return "boolean";
  }

  if (typeof value === "number") {
    return "number";
  }

  if (
    normalizedFieldName.includes("date") &&
    /^(\d{4}-\d{2}-\d{2})?$/.test(normalizedValue)
  ) {
    return "date";
  }

  if (
    normalizedFieldName.includes("time") &&
    /^(\d{2}:\d{2}(:\d{2})?)?$/.test(normalizedValue)
  ) {
    return "time";
  }

  if (isLikelyLongText(fieldName, normalizedValue)) {
    return "textarea";
  }

  return "text";
}

function shouldSpanFullWidth(fieldName, value) {
  return (
    isSignatureFieldName(fieldName) ||
    isImageDataUrl(value) ||
    Array.isArray(value) ||
    (value && typeof value === "object")
  );
}

function renderStructuredValue(value, keyPrefix = "detail", fieldName = "") {
  if (Array.isArray(value)) {
    if (!value.length) {
      return <div style={nestedEmptyValueStyle}>No details provided</div>;
    }

    const containsObjects = value.some((item) => item && typeof item === "object");

    if (!containsObjects) {
      return (
        <div style={nestedListStyle}>
          {value.map((item, index) => (
            <div key={`${keyPrefix}-${index}`} style={nestedListItemStyle}>
              {renderStructuredValue(item, `${keyPrefix}-${index}`, fieldName)}
            </div>
          ))}
        </div>
      );
    }

    return (
      <div style={nestedStackStyle}>
        {value.map((item, index) => (
          <div key={`${keyPrefix}-${index}`} style={nestedCardStyle}>
            <div style={nestedCardTitleStyle}>Entry {index + 1}</div>
            {renderStructuredValue(item, `${keyPrefix}-${index}`, fieldName)}
          </div>
        ))}
      </div>
    );
  }

  if (value && typeof value === "object") {
    const entries = Object.entries(value).filter(([, item]) => hasDisplayValue(item));

    if (!entries.length) {
      return <div style={nestedEmptyValueStyle}>No details provided</div>;
    }

    return (
      <div style={nestedObjectStyle}>
        {entries.map(([nestedKey, nestedValue]) => (
          <div key={`${keyPrefix}-${nestedKey}`} style={nestedFieldRowStyle}>
            <div style={nestedFieldLabelStyle}>{formatFieldLabel(nestedKey)}</div>
            {renderStructuredValue(
              nestedValue,
              `${keyPrefix}-${nestedKey}`,
              nestedKey,
            )}
          </div>
        ))}
      </div>
    );
  }

  if (isImageDataUrl(value)) {
    return (
      <div style={signaturePreviewCardStyle}>
        <img
          src={value}
          alt={`${formatFieldLabel(fieldName) || "Signature"} preview`}
          style={signaturePreviewImageStyle}
        />
      </div>
    );
  }

  return <div style={detailValueStyle}>{formatPrimitiveValue(value)}</div>;
}

function getStatusTheme(status) {
  if (status === "Completed") {
    return {
      border: "rgba(34,197,94,0.45)",
      background: "rgba(20,83,45,0.24)",
      color: "#bbf7d0",
    };
  }

  if (status === "In Review") {
    return {
      border: "rgba(249,115,22,0.42)",
      background: "rgba(124,45,18,0.28)",
      color: "#fdba74",
    };
  }

  if (status === "Rejected") {
    return {
      border: "rgba(107,114,128,0.42)",
      background: "rgba(55,65,81,0.24)",
      color: "#d1d5db",
    };
  }

  return {
    border: "rgba(250,204,21,0.38)",
    background: "rgba(250,204,21,0.12)",
    color: "#fef08a",
  };
}

export default function RequestDetailsModal({
  requestId,
  isOpen,
  refreshToken = 0,
  onClose,
  onSubmissionUpdated,
}) {
  const [request, setRequest] = useState(null);
  const [editableSubmission, setEditableSubmission] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);
  const [errorState, setErrorState] = useState({
    requestId: null,
    message: "",
  });

  useEffect(() => {
    if (!isOpen || !requestId) {
      return undefined;
    }

    let isCancelled = false;
    const originalOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    fetchSubmissionById(requestId)
      .then((submission) => {
        if (!isCancelled) {
          setRequest(submission);
          setEditableSubmission(createEditablePayload(submission));
          setIsEditing(false);
          setSaveMessage(null);
          setErrorState({
            requestId: null,
            message: "",
          });
        }
      })
      .catch((error) => {
        if (!isCancelled) {
          setRequest(null);
          setEditableSubmission(null);
          setIsEditing(false);
          setSaveMessage(null);
          setErrorState({
            requestId,
            message: error.message || "Unable to load request details right now.",
          });
        }
      });

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      isCancelled = true;
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, requestId, refreshToken, onClose]);

  function handleTopLevelFieldChange(fieldName, value) {
    setEditableSubmission((currentSubmission) => ({
      ...currentSubmission,
      [fieldName]: value,
    }));
  }

  function handleEditorValueChange(path, nextValue) {
    setEditableSubmission((currentSubmission) => ({
      ...currentSubmission,
      data: setValueAtPath(currentSubmission.data, path, nextValue),
    }));
  }

  function handleAddArrayItem(path, currentValue) {
    setEditableSubmission((currentSubmission) => ({
      ...currentSubmission,
      data: updateArrayAtPath(currentSubmission.data, path, (currentArray) => {
        const templateValue =
          currentArray.at(-1) ?? currentValue?.at?.(-1) ?? currentValue?.[0] ?? "";

        return [...currentArray, createEmptyValueFromTemplate(templateValue)];
      }),
    }));
  }

  function handleRemoveArrayItem(path, itemIndex) {
    setEditableSubmission((currentSubmission) => ({
      ...currentSubmission,
      data: updateArrayAtPath(currentSubmission.data, path, (currentArray) =>
        currentArray.filter((_, index) => index !== itemIndex),
      ),
    }));
  }

  function handleStartEditing() {
    if (!request) {
      return;
    }

    setEditableSubmission(createEditablePayload(request));
    setIsEditing(true);
    setSaveMessage(null);
  }

  function handleCancelEditing() {
    if (!request) {
      return;
    }

    setEditableSubmission(createEditablePayload(request));
    setIsEditing(false);
    setSaveMessage(null);
  }

  async function handleSaveChanges() {
    if (!editableSubmission || !requestId) {
      return;
    }

    setIsSaving(true);
    setSaveMessage(null);

    try {
      const response = await updateSubmission(requestId, editableSubmission);
      const updatedSubmission = response.submission;

      setRequest(updatedSubmission);
      setEditableSubmission(createEditablePayload(updatedSubmission));
      setIsEditing(false);
      setSaveMessage({
        type: "success",
        text: response.message || "Submission updated successfully.",
      });

      await onSubmissionUpdated?.(
        updatedSubmission,
        response.message || "Submission updated successfully.",
      );
    } catch (error) {
      setSaveMessage({
        type: "error",
        text: error.message || "Unable to save the updated submission.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  const activeRequest = request?.id === requestId ? request : null;
  const errorMessage =
    errorState.requestId === requestId ? errorState.message : "";
  const isLoading = Boolean(isOpen && requestId && !activeRequest && !errorMessage);

  const detailEntries = useMemo(() => {
    const excludedFields = new Set(["formType", "employeeName", "department"]);

    return Object.entries(activeRequest?.data ?? {}).filter(([key, value]) => {
      return !excludedFields.has(key) && hasDisplayValue(value);
    });
  }, [activeRequest]);

  if (!isOpen) {
    return null;
  }

  const statusTheme = getStatusTheme(
    isEditing ? editableSubmission?.status : activeRequest?.status,
  );
  const isAcknowledged = Boolean(activeRequest?.acknowledged);
  const requestTitle = activeRequest ? activeRequest.formType : `Submission #${requestId}`;

  return (
    <div style={overlayStyle} onMouseDown={onClose}>
      <div style={modalStyle} onMouseDown={(event) => event.stopPropagation()}>
        <div style={headerStyle}>
          <div>
            <p style={eyebrowStyle}>Request Details</p>
            <h3 style={titleStyle}>{requestTitle}</h3>
            {!isLoading && !errorMessage && activeRequest ? (
              <div style={headerMetaRowStyle}>
                <span
                  style={{
                    ...statusPillStyle,
                    borderColor: statusTheme.border,
                    background: statusTheme.background,
                    color: statusTheme.color,
                  }}
                >
                  {isEditing ? editableSubmission?.status || "New" : activeRequest.status}
                </span>

                <span style={modePillStyle}>
                  {isEditing ? "Edit Mode" : "View Mode"}
                </span>

                <span
                  style={{
                    ...acknowledgedPillStyle,
                    ...(isAcknowledged
                      ? acknowledgedPillActiveStyle
                      : acknowledgedPillQuietStyle),
                  }}
                >
                  {isAcknowledged ? "Acknowledged" : "Needs Acknowledgement"}
                </span>

                <span style={submittedMetaStyle}>
                  Submitted {formatDate(activeRequest.submittedAt)}
                </span>
              </div>
            ) : null}
            <p style={descriptionStyle}>
              Open the saved record, switch between view mode and edit mode, and
              save corrections back to the server without leaving the inbox.
            </p>
          </div>

          <div style={headerActionsStyle}>
            {!isLoading && !errorMessage && activeRequest ? (
              <button
                type="button"
                style={editButtonStyle}
                onClick={isEditing ? handleCancelEditing : handleStartEditing}
                disabled={isSaving}
              >
                {isEditing ? "Return To View Mode" : "Switch To Edit Mode"}
              </button>
            ) : null}

            {!isLoading && !errorMessage && activeRequest && isEditing ? (
              <button
                type="button"
                style={saveChangesButtonStyle}
                onClick={handleSaveChanges}
                disabled={isSaving}
              >
                {isSaving ? "Saving..." : "Save Changes"}
              </button>
            ) : null}

            <button type="button" style={closeButtonStyle} onClick={onClose}>
              Close Details
            </button>
          </div>
        </div>

        {saveMessage ? (
          <div
            style={{
              ...infoCardStyle,
              ...(saveMessage.type === "error" ? errorCardStyle : successCardStyle),
              marginBottom: "18px",
            }}
          >
            {saveMessage.text}
          </div>
        ) : null}

        {isLoading ? (
          <div style={infoCardStyle}>Loading request details...</div>
        ) : null}

        {!isLoading && errorMessage ? (
          <div style={{ ...infoCardStyle, ...errorCardStyle }}>{errorMessage}</div>
        ) : null}

        {!isLoading && !errorMessage && activeRequest ? (
          <>
            <div style={summaryGridStyle}>
              <div style={summaryCardStyle}>
                <div style={summaryLabelStyle}>Submission ID</div>
                <div style={summaryValueStyle}>#{activeRequest.id}</div>
              </div>

              <div style={summaryCardStyle}>
                <div style={summaryLabelStyle}>Form Type</div>
                {isEditing ? (
                  <input
                    type="text"
                    value={editableSubmission?.formType || ""}
                    onChange={(event) =>
                      handleTopLevelFieldChange("formType", event.target.value)
                    }
                    style={summaryInputStyle}
                  />
                ) : (
                  <div style={summaryValueStyle}>{activeRequest.formType}</div>
                )}
              </div>

              <div style={summaryCardStyle}>
                <div style={summaryLabelStyle}>Category</div>
                <div style={summaryValueStyle}>
                  {activeRequest.category || "General"}
                </div>
              </div>

              <div style={summaryCardStyle}>
                <div style={summaryLabelStyle}>Employee Name</div>
                <div style={summaryValueStyle}>
                  {activeRequest.employeeName || "Not provided"}
                </div>
              </div>

              <div style={summaryCardStyle}>
                <div style={summaryLabelStyle}>Department</div>
                <div style={summaryValueStyle}>
                  {activeRequest.department || "Not provided"}
                </div>
              </div>

              <div style={summaryCardStyle}>
                <div style={summaryLabelStyle}>Status</div>
                {isEditing ? (
                  <select
                    value={editableSubmission?.status || "New"}
                    onChange={(event) =>
                      handleTopLevelFieldChange("status", event.target.value)
                    }
                    style={summaryInputStyle}
                  >
                    {REQUEST_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div
                    style={{
                      ...statusPillStyle,
                      borderColor: statusTheme.border,
                      background: statusTheme.background,
                      color: statusTheme.color,
                    }}
                  >
                    {activeRequest.status}
                  </div>
                )}
              </div>

              <div style={summaryCardStyle}>
                <div style={summaryLabelStyle}>Acknowledged</div>
                <div style={summaryValueStyle}>
                  {activeRequest.acknowledged ? "Yes" : "No"}
                </div>
              </div>

              <div style={summaryCardStyle}>
                <div style={summaryLabelStyle}>Submitted</div>
                <div style={summaryValueStyle}>
                  {formatDate(activeRequest.submittedAt)}
                </div>
              </div>

              <div style={summaryCardStyle}>
                <div style={summaryLabelStyle}>Last Updated</div>
                <div style={summaryValueStyle}>
                  {formatDate(activeRequest.updatedAt || activeRequest.submittedAt)}
                </div>
              </div>

              <div style={summaryCardStyle}>
                <div style={summaryLabelStyle}>Completed By</div>
                <div style={summaryValueStyle}>
                  {activeRequest.completedBy || "Not completed yet"}
                </div>
              </div>

              <div style={summaryCardStyle}>
                <div style={summaryLabelStyle}>Completed On</div>
                <div style={summaryValueStyle}>
                  {activeRequest.completedAt
                    ? formatDate(activeRequest.completedAt)
                    : "Not completed yet"}
                </div>
              </div>
            </div>

            {!isEditing ? (
              <section style={detailSectionStyle}>
                <h4 style={detailSectionTitleStyle}>Submitted Information</h4>

                {detailEntries.length ? (
                  <div style={detailGridStyle}>
                    {detailEntries.map(([key, value]) => (
                      <div
                        key={key}
                        style={{
                          ...detailCardStyle,
                          gridColumn: shouldSpanFullWidth(key, value) ? "1 / -1" : "auto",
                        }}
                      >
                        <div style={summaryLabelStyle}>{formatFieldLabel(key)}</div>
                        {renderStructuredValue(value, key, key)}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={infoCardStyle}>
                    No additional field data was included in this request.
                  </div>
                )}
              </section>
            ) : (
              <section style={detailSectionStyle}>
                <h4 style={detailSectionTitleStyle}>Edit Submitted Information</h4>
                <p style={editDescriptionStyle}>
                  Update any saved field below, then save to re-store the form on
                  the backend and keep it searchable in the admin inbox.
                </p>

                {editableSubmission?.data &&
                Object.keys(editableSubmission.data).length ? (
                  <div style={editorGridStyle}>
                    {Object.entries(editableSubmission.data).map(([key, value]) => (
                      <div
                        key={key}
                        style={{
                          ...editorCardStyle,
                          gridColumn: shouldSpanFullWidth(key, value) ? "1 / -1" : "auto",
                        }}
                      >
                        <div style={summaryLabelStyle}>{formatFieldLabel(key)}</div>
                        {renderEditableValue({
                          fieldName: key,
                          value,
                          path: [key],
                          onChange: handleEditorValueChange,
                          onAddArrayItem: handleAddArrayItem,
                          onRemoveArrayItem: handleRemoveArrayItem,
                        })}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={infoCardStyle}>
                    No editable form fields were found in this request record.
                  </div>
                )}

                <div style={editorActionsStyle}>
                  <button
                    type="button"
                    style={editButtonStyle}
                    onClick={handleCancelEditing}
                    disabled={isSaving}
                  >
                    Return To View Mode
                  </button>

                  <button
                    type="button"
                    style={saveChangesButtonStyle}
                    onClick={handleSaveChanges}
                    disabled={isSaving}
                  >
                    {isSaving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </section>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}

function renderEditableValue({
  fieldName,
  value,
  path,
  onChange,
  onAddArrayItem,
  onRemoveArrayItem,
}) {
  if (Array.isArray(value)) {
    return (
      <div style={editorArrayStackStyle}>
        <div style={editorArrayHeaderStyle}>
          <span style={editorArrayMetaStyle}>
            {value.length} saved {value.length === 1 ? "entry" : "entries"}
          </span>

          <button
            type="button"
            style={addRowButtonStyle}
            onClick={() => onAddArrayItem(path, value)}
          >
            Add Entry
          </button>
        </div>

        {value.length ? (
          value.map((item, index) => (
            <div key={`${path.join("-")}-${index}`} style={editorArrayCardStyle}>
              <div style={editorArrayItemHeaderStyle}>
                <strong style={editorArrayTitleStyle}>Entry {index + 1}</strong>

                <button
                  type="button"
                  style={removeRowButtonStyle}
                  onClick={() => onRemoveArrayItem(path, index)}
                >
                  Remove
                </button>
              </div>

              {renderEditableValue({
                fieldName: `${fieldName}-${index}`,
                value: item,
                path: [...path, index],
                onChange,
                onAddArrayItem,
                onRemoveArrayItem,
              })}
            </div>
          ))
        ) : (
          <div style={nestedEmptyValueStyle}>No entries saved yet.</div>
        )}
      </div>
    );
  }

  if (value && typeof value === "object") {
    return (
      <div style={editorNestedGridStyle}>
        {Object.entries(value).map(([nestedKey, nestedValue]) => (
          <div
            key={`${path.join("-")}-${nestedKey}`}
            style={{
              ...editorNestedFieldStyle,
              gridColumn:
                Array.isArray(nestedValue) ||
                (nestedValue &&
                  typeof nestedValue === "object" &&
                  !Array.isArray(nestedValue))
                  ? "1 / -1"
                  : "auto",
            }}
          >
            <div style={editorFieldLabelStyle}>{formatFieldLabel(nestedKey)}</div>
            {renderEditableValue({
              fieldName: nestedKey,
              value: nestedValue,
              path: [...path, nestedKey],
              onChange,
              onAddArrayItem,
              onRemoveArrayItem,
            })}
          </div>
        ))}
      </div>
    );
  }

  const inputKind = getInputKind(fieldName, value);

  if (inputKind === "boolean") {
    return (
      <label style={checkboxRowStyle}>
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onChange(path, event.target.checked)}
          style={checkboxInputStyle}
        />
        <span style={checkboxLabelStyle}>Checked = Yes</span>
      </label>
    );
  }

  if (inputKind === "signature") {
    return (
      <div style={signatureEditorWrapStyle}>
        <SignaturePadField
          value={typeof value === "string" ? value : ""}
          onChange={(nextValue) => onChange(path, nextValue)}
        />
        <div style={signatureEditorHelpStyle}>
          Draw directly in the signature box to replace the saved signature, or
          clear it if the signature should be removed from this record.
        </div>
      </div>
    );
  }

  if (inputKind === "textarea") {
    return (
      <textarea
        rows={4}
        value={value ?? ""}
        onChange={(event) => onChange(path, event.target.value)}
        style={editorInputStyle}
      />
    );
  }

  if (inputKind === "number") {
    return (
      <input
        type="number"
        value={value ?? ""}
        onChange={(event) =>
          onChange(
            path,
            event.target.value === "" ? "" : Number(event.target.value),
          )
        }
        style={editorInputStyle}
      />
    );
  }

  return (
    <input
      type={inputKind}
      value={value ?? ""}
      onChange={(event) => onChange(path, event.target.value)}
      style={editorInputStyle}
    />
  );
}

const overlayStyle = {
  position: "fixed",
  inset: 0,
  background: "rgba(0, 0, 0, 0.74)",
  backdropFilter: "blur(4px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "24px",
  zIndex: 1000,
};

const modalStyle = {
  width: "min(1080px, 100%)",
  maxHeight: "90vh",
  overflowY: "auto",
  background: "#0c0c0c",
  border: "1px solid #2a2a2a",
  borderRadius: "24px",
  padding: "24px",
  boxShadow: "0 30px 80px rgba(0, 0, 0, 0.45)",
};

const headerStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: "16px",
  alignItems: "flex-start",
  flexWrap: "wrap",
  marginBottom: "24px",
};

const headerActionsStyle = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  flexWrap: "wrap",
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
  margin: "10px 0 10px",
  color: "#fff",
  fontSize: "30px",
};

const descriptionStyle = {
  margin: "12px 0 0",
  color: "#cfcfcf",
  lineHeight: 1.6,
  maxWidth: "680px",
};

const headerMetaRowStyle = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
  alignItems: "center",
};

const modePillStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "rgba(220,38,38,0.12)",
  border: "1px solid rgba(220,38,38,0.22)",
  color: "#fca5a5",
  borderRadius: "999px",
  padding: "7px 12px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
};

const acknowledgedPillStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "999px",
  padding: "7px 12px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  border: "1px solid transparent",
};

const acknowledgedPillActiveStyle = {
  background: "rgba(20,83,45,0.24)",
  borderColor: "rgba(34,197,94,0.24)",
  color: "#bbf7d0",
};

const acknowledgedPillQuietStyle = {
  background: "rgba(250,204,21,0.14)",
  borderColor: "rgba(250,204,21,0.24)",
  color: "#fde68a",
};

const submittedMetaStyle = {
  color: "#d4d4d4",
  fontSize: "13px",
  fontWeight: 700,
};

const closeButtonStyle = {
  background: "#151515",
  color: "#fff",
  border: "1px solid #2a2a2a",
  borderRadius: "12px",
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 700,
};

const editButtonStyle = {
  background: "#171717",
  color: "var(--company-text-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "12px",
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 700,
};

const saveChangesButtonStyle = {
  background: "var(--company-primary-color)",
  color: "var(--company-secondary-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "12px",
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 800,
};

const infoCardStyle = {
  background: "#111111",
  border: "1px solid #2a2a2a",
  color: "#d4d4d4",
  borderRadius: "16px",
  padding: "18px",
};

const successCardStyle = {
  borderColor: "rgba(34,197,94,0.24)",
  background: "rgba(20,83,45,0.24)",
  color: "#ecfdf5",
};

const errorCardStyle = {
  borderColor: "rgba(239,68,68,0.32)",
  background: "rgba(127,29,29,0.22)",
  color: "#fecaca",
};

const summaryGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "14px",
};

const summaryCardStyle = {
  background: "#111111",
  border: "1px solid #262626",
  borderRadius: "18px",
  padding: "18px",
};

const summaryLabelStyle = {
  color: "#9ca3af",
  fontSize: "12px",
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  marginBottom: "8px",
};

const summaryValueStyle = {
  color: "#f9fafb",
  fontSize: "16px",
  lineHeight: 1.5,
};

const summaryInputStyle = {
  width: "100%",
  background: "#121212",
  color: "#fff",
  border: "1px solid #2c2c2c",
  borderRadius: "14px",
  padding: "12px 14px",
  fontSize: "15px",
  outline: "none",
  minHeight: "48px",
};

const statusPillStyle = {
  display: "inline-flex",
  border: "1px solid transparent",
  borderRadius: "999px",
  padding: "7px 12px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
};

const detailSectionStyle = {
  marginTop: "24px",
};

const detailSectionTitleStyle = {
  margin: "0 0 16px",
  color: "#fff",
  fontSize: "22px",
};

const editDescriptionStyle = {
  margin: "0 0 18px",
  color: "#cfcfcf",
  lineHeight: 1.7,
};

const detailGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "14px",
};

const detailCardStyle = {
  background: "rgba(17,17,17,0.96)",
  border: "1px solid #262626",
  borderRadius: "18px",
  padding: "18px",
};

const detailValueStyle = {
  color: "#f3f4f6",
  fontSize: "15px",
  lineHeight: 1.7,
  whiteSpace: "pre-wrap",
};

const signaturePreviewCardStyle = {
  background: "#0f0f0f",
  border: "1px solid rgba(250,204,21,0.16)",
  borderRadius: "16px",
  padding: "12px",
};

const signaturePreviewImageStyle = {
  display: "block",
  width: "100%",
  maxWidth: "560px",
  height: "180px",
  objectFit: "contain",
  background: "#0a0a0a",
  border: "1px dashed #333333",
  borderRadius: "12px",
};

const nestedObjectStyle = {
  display: "grid",
  gap: "12px",
};

const nestedFieldRowStyle = {
  background: "#111111",
  border: "1px solid #262626",
  borderRadius: "14px",
  padding: "12px",
};

const nestedFieldLabelStyle = {
  color: "var(--company-warning-color)",
  fontSize: "12px",
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  marginBottom: "8px",
};

const nestedListStyle = {
  display: "grid",
  gap: "8px",
};

const nestedListItemStyle = {
  background: "#111111",
  border: "1px solid #262626",
  borderRadius: "12px",
  padding: "10px 12px",
  color: "#f3f4f6",
};

const nestedStackStyle = {
  display: "grid",
  gap: "12px",
};

const nestedCardStyle = {
  background: "#111111",
  border: "1px solid #262626",
  borderRadius: "14px",
  padding: "12px",
};

const nestedCardTitleStyle = {
  color: "var(--company-warning-color)",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  marginBottom: "10px",
};

const nestedEmptyValueStyle = {
  color: "#9ca3af",
  fontSize: "14px",
};

const editorGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: "14px",
};

const editorCardStyle = {
  background: "rgba(17,17,17,0.96)",
  border: "1px solid #262626",
  borderRadius: "18px",
  padding: "18px",
};

const editorInputStyle = {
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

const signatureEditorWrapStyle = {
  display: "grid",
  gap: "10px",
};

const signatureEditorHelpStyle = {
  color: "#d4d4d4",
  fontSize: "13px",
  lineHeight: 1.6,
};

const editorNestedGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "14px",
};

const editorNestedFieldStyle = {
  display: "grid",
  gap: "8px",
  background: "#101010",
  border: "1px solid #242424",
  borderRadius: "14px",
  padding: "12px",
};

const editorFieldLabelStyle = {
  color: "var(--company-warning-color)",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const editorArrayStackStyle = {
  display: "grid",
  gap: "12px",
};

const editorArrayHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "12px",
  flexWrap: "wrap",
};

const editorArrayMetaStyle = {
  color: "#cfcfcf",
  fontSize: "14px",
};

const editorArrayCardStyle = {
  background: "#101010",
  border: "1px solid #242424",
  borderRadius: "16px",
  padding: "14px",
};

const editorArrayItemHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "12px",
  flexWrap: "wrap",
  marginBottom: "12px",
};

const editorArrayTitleStyle = {
  color: "var(--company-warning-color)",
};

const addRowButtonStyle = {
  background: "#171717",
  color: "var(--company-text-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "12px",
  padding: "10px 14px",
  fontWeight: 700,
  cursor: "pointer",
};

const removeRowButtonStyle = {
  background: "transparent",
  color: "#fca5a5",
  border: "1px solid rgba(239,68,68,0.3)",
  borderRadius: "10px",
  padding: "8px 12px",
  fontWeight: 700,
  cursor: "pointer",
};

const checkboxRowStyle = {
  display: "flex",
  alignItems: "flex-start",
  gap: "10px",
  background: "#111111",
  border: "1px solid #2a2a2a",
  borderRadius: "14px",
  padding: "14px 16px",
};

const checkboxInputStyle = {
  marginTop: "2px",
  accentColor: "var(--company-accent-color)",
};

const checkboxLabelStyle = {
  color: "#f3f4f6",
  lineHeight: 1.6,
};

const editorActionsStyle = {
  display: "flex",
  justifyContent: "flex-end",
  gap: "12px",
  flexWrap: "wrap",
  marginTop: "20px",
};
