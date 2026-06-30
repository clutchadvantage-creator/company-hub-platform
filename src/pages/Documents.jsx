import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import CategoryCard from "../components/CategoryCard";
import DocumentCard from "../components/DocumentCard";
import DocumentImpactTracker from "../components/DocumentImpactTracker";
import FormCard from "../components/FormCard";
import FormModal from "../components/FormModal";
import FormRenderer from "../components/FormRenderer";
import SectionTitle from "../components/SectionTitle";
import { documentFormDefinitions as formDefinitions } from "../data/documentFormDefinitions";
import { useCompanyProfile } from "../hooks/useCompanyProfile";
import useOptionalAdminSession from "../hooks/useOptionalAdminSession";
import {
  createDocumentDepartment,
  deleteDepartmentDocument,
  deleteDocumentDepartment,
  fetchDepartmentDocuments,
  replaceDepartmentDocumentFile,
  updateDocumentDepartment,
  updateDepartmentDocument,
  uploadDepartmentDocument,
} from "../services/documentsApi";

const acceptedDocumentTypes =
  ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg";

function normalizeTextValue(value) {
  return String(value || "").trim();
}

function findDepartmentByTitle(departments, value) {
  const normalizedValue = normalizeTextValue(value).toLowerCase();

  if (!normalizedValue) {
    return null;
  }

  return (
    departments.find(
      (department) =>
        normalizeTextValue(department.title).toLowerCase() === normalizedValue,
    ) || null
  );
}

function resolveDepartmentTitle(departments, preferredDepartment) {
  return (
    findDepartmentByTitle(departments, preferredDepartment)?.title ||
    departments[0]?.title ||
    ""
  );
}

function createDocumentDraft(department = "") {
  return {
    title: "",
    department,
    description: "",
  };
}

function createDepartmentDraft() {
  return {
    title: "",
    description: "",
  };
}

function buildDocumentSearchText(item) {
  return [
    item.title,
    item.description,
    item.department,
    item.originalFileName,
    item.fileExtension,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export default function Documents() {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentProfile } = useCompanyProfile();
  const { isAdmin, adminName } = useOptionalAdminSession();
  const searchParams = useMemo(
    () => new URLSearchParams(location.search),
    [location.search],
  );
  const requestedDepartment = searchParams.get("department");
  const [activeFormId, setActiveFormId] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [documentDepartments, setDocumentDepartments] = useState([]);
  const [departmentDocuments, setDepartmentDocuments] = useState([]);
  const [selectedDepartment, setSelectedDepartment] = useState(() =>
    normalizeTextValue(requestedDepartment),
  );
  const [documentSearchQuery, setDocumentSearchQuery] = useState("");
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true);
  const [documentsErrorMessage, setDocumentsErrorMessage] = useState("");
  const [documentFeedback, setDocumentFeedback] = useState(null);
  const [departmentFeedback, setDepartmentFeedback] = useState(null);
  const [documentDraft, setDocumentDraft] = useState(() =>
    createDocumentDraft(normalizeTextValue(requestedDepartment)),
  );
  const [selectedDocumentFile, setSelectedDocumentFile] = useState(null);
  const [editingDocumentId, setEditingDocumentId] = useState("");
  const [departmentDraft, setDepartmentDraft] = useState(createDepartmentDraft);
  const [editingDepartmentId, setEditingDepartmentId] = useState("");
  const [isSavingDocument, setIsSavingDocument] = useState(false);
  const [isSavingDepartment, setIsSavingDepartment] = useState(false);
  const requestedFormId = searchParams.get("form");
  const activeForm = useMemo(() => {
    const formId = activeFormId || requestedFormId;
    return formDefinitions.find((form) => form.id === formId) ?? null;
  }, [activeFormId, requestedFormId]);

  useEffect(() => {
    if (!successMessage) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setSuccessMessage("");
    }, 5000);

    return () => window.clearTimeout(timeoutId);
  }, [successMessage]);

  useEffect(() => {
    if (!documentFeedback) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setDocumentFeedback(null);
    }, 5000);

    return () => window.clearTimeout(timeoutId);
  }, [documentFeedback]);

  useEffect(() => {
    if (!departmentFeedback) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setDepartmentFeedback(null);
    }, 5000);

    return () => window.clearTimeout(timeoutId);
  }, [departmentFeedback]);

  const applyDocumentCenterResponse = useCallback(
    (response, preferredDepartment = "") => {
      const nextDepartments = Array.isArray(response?.departments)
        ? response.departments
        : [];
      const nextDocuments = Array.isArray(response?.items) ? response.items : [];
      const resolvedDepartment = resolveDepartmentTitle(
        nextDepartments,
        preferredDepartment,
      );

      setDocumentDepartments(nextDepartments);
      setDepartmentDocuments(nextDocuments);
      setSelectedDepartment(resolvedDepartment);
      setDocumentDraft((currentDraft) => ({
        ...currentDraft,
        department:
          findDepartmentByTitle(nextDepartments, currentDraft.department)?.title ||
          resolvedDepartment,
      }));
    },
    [],
  );

  const loadDocumentCenterData = useCallback(async (preferredDepartment = "") => {
    setIsLoadingDocuments(true);
    setDocumentsErrorMessage("");

    try {
      const response = await fetchDepartmentDocuments();
      applyDocumentCenterResponse(response, preferredDepartment);
    } catch (error) {
      setDocumentsErrorMessage(
        error.message || "Unable to load department documents.",
      );
    } finally {
      setIsLoadingDocuments(false);
    }
  }, [applyDocumentCenterResponse]);

  useEffect(() => {
    let isCancelled = false;
    async function initializeDocumentCenter() {
      setIsLoadingDocuments(true);
      setDocumentsErrorMessage("");

      try {
        const response = await fetchDepartmentDocuments();

        if (!isCancelled) {
          applyDocumentCenterResponse(response, requestedDepartment);
        }
      } catch (error) {
        if (!isCancelled) {
          setDocumentsErrorMessage(
            error.message || "Unable to load department documents.",
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingDocuments(false);
        }
      }
    }

    initializeDocumentCenter();

    return () => {
      isCancelled = true;
    };
  }, [applyDocumentCenterResponse, requestedDepartment]);

  const documentCountByDepartment = useMemo(() => {
    return departmentDocuments.reduce((counts, item) => {
      const departmentName = normalizeTextValue(item.department);

      if (!departmentName) {
        return counts;
      }

      counts[departmentName] = (counts[departmentName] || 0) + 1;
      return counts;
    }, {});
  }, [departmentDocuments]);

  const categoryCards = useMemo(() => {
    return documentDepartments.map((department) => ({
      ...department,
      count: documentCountByDepartment[department.title] || 0,
    }));
  }, [documentCountByDepartment, documentDepartments]);

  const activeCategory = useMemo(() => {
    return (
      categoryCards.find((category) => category.title === selectedDepartment) ??
      categoryCards[0] ??
      null
    );
  }, [categoryCards, selectedDepartment]);

  const selectedDepartmentDocuments = useMemo(() => {
    const normalizedQuery = documentSearchQuery.trim().toLowerCase();

    return departmentDocuments.filter((item) => {
      if (item.department !== selectedDepartment) {
        return false;
      }

      if (
        normalizedQuery &&
        !buildDocumentSearchText(item).includes(normalizedQuery)
      ) {
        return false;
      }

      return true;
    });
  }, [departmentDocuments, documentSearchQuery, selectedDepartment]);

  const totalDepartmentDocuments = useMemo(() => {
    return documentCountByDepartment[selectedDepartment] || 0;
  }, [documentCountByDepartment, selectedDepartment]);

  const heroBackground = currentProfile.backgroundImageUrl
    ? `linear-gradient(135deg, color-mix(in srgb, var(--company-accent-color) 36%, rgba(10,10,10,0.58)), rgba(10,10,10,0.82) 52%, color-mix(in srgb, var(--company-warning-color) 12%, transparent)), url(${currentProfile.backgroundImageUrl})`
    : "linear-gradient(135deg, color-mix(in srgb, var(--company-accent-color) 34%, rgba(10,10,10,0.58)), rgba(10,10,10,0.82) 52%, color-mix(in srgb, var(--company-warning-color) 12%, transparent))";

  const clearAutoOpenFormQuery = () => {
    const nextSearchParams = new URLSearchParams(location.search);

    if (!nextSearchParams.has("form")) {
      return;
    }

    nextSearchParams.delete("form");
    const nextSearch = nextSearchParams.toString();

    navigate(
      {
        pathname: location.pathname,
        search: nextSearch ? `?${nextSearch}` : "",
      },
      { replace: true },
    );
  };

  const handleCloseForm = () => {
    setActiveFormId(null);
    clearAutoOpenFormQuery();
  };

  const handleOpenForm = (form) => {
    setActiveFormId(form.id);
  };

  const handleFormSuccess = (message) => {
    setActiveFormId(null);
    clearAutoOpenFormQuery();
    setSuccessMessage(message || "Form submitted successfully.");
  };

  function handleSelectDepartment(department) {
    setSelectedDepartment(department);
    setDocumentSearchQuery("");

    if (!editingDocumentId) {
      setDocumentDraft((currentDraft) => ({
        ...currentDraft,
        department,
      }));
    }
  }

  function resetDocumentEditor(nextDepartment = selectedDepartment) {
    setDocumentDraft(
      createDocumentDraft(
        resolveDepartmentTitle(documentDepartments, nextDepartment),
      ),
    );
    setSelectedDocumentFile(null);
    setEditingDocumentId("");
  }

  function handleDocumentDraftChange(fieldName, value) {
    setDocumentDraft((currentDraft) => ({
      ...currentDraft,
      [fieldName]: value,
    }));
  }

  function handleEditDocument(item) {
    const nextDepartment =
      findDepartmentByTitle(documentDepartments, item.department)?.title ||
      item.department ||
      resolveDepartmentTitle(documentDepartments, selectedDepartment);

    setSelectedDepartment(nextDepartment);
    setDocumentDraft({
      title: item.title || "",
      department: nextDepartment,
      description: item.description || "",
    });
    setSelectedDocumentFile(null);
    setEditingDocumentId(item.id);
    setDocumentFeedback(null);
  }

  function resetDepartmentEditor() {
    setDepartmentDraft(createDepartmentDraft());
    setEditingDepartmentId("");
  }

  function handleDepartmentDraftChange(fieldName, value) {
    setDepartmentDraft((currentDraft) => ({
      ...currentDraft,
      [fieldName]: value,
    }));
  }

  function handleEditDepartment(department) {
    setDepartmentDraft({
      title: department.title || "",
      description: department.description || "",
    });
    setEditingDepartmentId(department.id);
    setDepartmentFeedback(null);
  }

  async function handleDeleteDepartment(department) {
    const shouldDelete = window.confirm(
      `Delete the ${department.title || "selected"} department?`,
    );

    if (!shouldDelete) {
      return;
    }

    setIsSavingDepartment(true);
    setDepartmentFeedback(null);

    try {
      const response = await deleteDocumentDepartment(department.id);
      await loadDocumentCenterData(
        selectedDepartment === department.title ? "" : selectedDepartment,
      );

      if (editingDepartmentId === department.id) {
        resetDepartmentEditor();
      }

      setDepartmentFeedback({
        type: "success",
        text:
          response.message || "Document department deleted successfully.",
      });
    } catch (error) {
      setDepartmentFeedback({
        type: "error",
        text:
          error.message || "Unable to delete the document department right now.",
      });
    } finally {
      setIsSavingDepartment(false);
    }
  }

  async function handleDepartmentSubmit(event) {
    event.preventDefault();
    const trimmedTitle = departmentDraft.title.trim();
    const previousDepartmentTitle =
      categoryCards.find((department) => department.id === editingDepartmentId)
        ?.title || "";

    if (!trimmedTitle) {
      setDepartmentFeedback({
        type: "error",
        text: "Department name is required before saving.",
      });
      return;
    }

    setIsSavingDepartment(true);
    setDepartmentFeedback(null);

    try {
      const response = editingDepartmentId
        ? await updateDocumentDepartment(editingDepartmentId, departmentDraft)
        : await createDocumentDepartment(departmentDraft);
      const nextDepartmentTitle = response?.item?.title || trimmedTitle;

      await loadDocumentCenterData(nextDepartmentTitle);

      if (
        previousDepartmentTitle &&
        documentDraft.department === previousDepartmentTitle
      ) {
        setDocumentDraft((currentDraft) => ({
          ...currentDraft,
          department: nextDepartmentTitle,
        }));
      }

      resetDepartmentEditor();
      setDepartmentFeedback({
        type: "success",
        text: editingDepartmentId
          ? response.message || "Document department updated successfully."
          : response.message || "Document department created successfully.",
      });
    } catch (error) {
      setDepartmentFeedback({
        type: "error",
        text:
          error.message || "Unable to save the document department right now.",
      });
    } finally {
      setIsSavingDepartment(false);
    }
  }

  async function handleDeleteDocument(item) {
    const shouldDelete = window.confirm(
      `Delete ${item.title || "this department document"}?`,
    );

    if (!shouldDelete) {
      return;
    }

    setIsSavingDocument(true);
    setDocumentFeedback(null);

    try {
      const response = await deleteDepartmentDocument(item.id);
      await loadDocumentCenterData(item.department || selectedDepartment);

      if (editingDocumentId === item.id) {
        resetDocumentEditor(item.department || selectedDepartment);
      }

      setDocumentFeedback({
        type: "success",
        text:
          response.message || "Department document deleted successfully.",
      });
    } catch (error) {
      setDocumentFeedback({
        type: "error",
        text:
          error.message || "Unable to delete the department document right now.",
      });
    } finally {
      setIsSavingDocument(false);
    }
  }

  async function handleDocumentSubmit(event) {
    event.preventDefault();
    const isReplacingDocumentFile = Boolean(selectedDocumentFile);

    if (!documentDraft.title.trim()) {
      setDocumentFeedback({
        type: "error",
        text: "Document title is required before saving.",
      });
      return;
    }

    if (!documentDraft.department) {
      setDocumentFeedback({
        type: "error",
        text: "Create or choose a department before saving documents.",
      });
      return;
    }

    if (!editingDocumentId && !selectedDocumentFile) {
      setDocumentFeedback({
        type: "error",
        text: "Choose a file before uploading a new department document.",
      });
      return;
    }

    setIsSavingDocument(true);
    setDocumentFeedback(null);

    try {
      let response = null;

      if (editingDocumentId) {
        response = await updateDepartmentDocument(editingDocumentId, documentDraft);

        if (isReplacingDocumentFile) {
          response = await replaceDepartmentDocumentFile(
            editingDocumentId,
            selectedDocumentFile,
          );
        }
      } else {
        response = await uploadDepartmentDocument({
          ...documentDraft,
          file: selectedDocumentFile,
        });
      }

      await loadDocumentCenterData(documentDraft.department);
      setSelectedDepartment(documentDraft.department);
      resetDocumentEditor(documentDraft.department);
      setDocumentFeedback({
        type: "success",
        text: editingDocumentId
          ? isReplacingDocumentFile
            ? "Department document updated and file replaced successfully."
            : response.message || "Department document updated successfully."
          : response.message || "Department document uploaded successfully.",
      });
    } catch (error) {
      if (editingDocumentId) {
        await loadDocumentCenterData(documentDraft.department);
      }

      setDocumentFeedback({
        type: "error",
        text:
          error.message || "Unable to save the department document right now.",
      });
    } finally {
      setIsSavingDocument(false);
    }
  }

  const selectedDepartmentLabel =
    activeCategory?.title || selectedDepartment || "Department Library";
  const selectedDepartmentDescription =
    activeCategory?.description ||
    (categoryCards.length
      ? "Open the saved documents for this department."
      : isAdmin
        ? "Create a department below to start your company document center."
        : "No document departments have been configured yet.");

  return (
    <>
      <section style={{ ...heroStyle, backgroundImage: heroBackground }}>
        <div style={heroContentStyle}>
          <p style={eyebrowStyle}>Document Center</p>

          <h2 style={heroTitleStyle}>
            Your one stop shop for forms, department documents,
            and critical company information.
          </h2>

          <p style={heroCopyStyle}>
            Employees can open and print department documents from one place,
            while logged-in admins can upload and maintain the live document
            library without leaving this page.
          </p>

          <div style={heroDividerStyle} />
        </div>
      </section>

      {successMessage ? (
        <section style={successBannerStyle}>{successMessage}</section>
      ) : null}

      <section style={sectionStyle}>
        <div style={sectionHeaderStyle}>
          <SectionTitle
            eyebrow="Digital Forms"
            title="-Submit Requests-"
            as="h3"
            titleStyle={sectionTitleStyle}
            descriptionStyle={sectionCopyStyle}
            description="Submit forms quickly and directly to management with these pre-made forms and documents."
          />
        </div>

        <div style={formsGridStyle}>
          {formDefinitions.map((form) => (
            <FormCard
              key={form.id}
              title={form.title}
              description={form.description}
              onOpen={() => handleOpenForm(form)}
            />
          ))}
        </div>
      </section>

      <section style={sectionStyle}>
        <div style={sectionHeaderStyle}>
          <SectionTitle
            eyebrow="Resource Libraries"
            title="-Department Document Center-"
            as="h3"
            titleStyle={sectionTitleStyle}
            descriptionStyle={sectionCopyStyle}
            description="Click a department to open its live document shelf, then view, print, or download saved files. Logged-in admins can upload and maintain records directly from this page."
          />
        </div>

        {isAdmin ? (
          <div style={adminStatusBannerStyle}>
            Admin controls are active for {adminName}. You can upload, edit,
            replace, and remove department documents from this page, and you
            can also create, edit, or retire departments as your company
            structure changes.
          </div>
        ) : null}

        {categoryCards.length ? (
          <div style={categoryGridStyle}>
            {categoryCards.map((category) => (
              <CategoryCard
                key={category.id || category.title}
                title={category.title}
                description={category.description}
                count={category.count}
                countLabel="documents"
                footerText="Open department library"
                isActive={selectedDepartment === category.title}
                onClick={() => handleSelectDepartment(category.title)}
              />
            ))}
          </div>
        ) : (
          <div style={emptyStateStyle}>
            {isAdmin
              ? "No document departments exist yet. Use the department manager below to create the first one."
              : "No document departments have been configured yet."}
          </div>
        )}

        <div style={documentWorkspaceStyle}>
          <div style={documentWorkspaceHeaderStyle}>
            <div style={documentWorkspaceCopyWrapStyle}>
              <span style={selectedDepartmentPillStyle}>
                {categoryCards.length ? selectedDepartmentLabel : "Setup Needed"}
              </span>
              <h4 style={documentWorkspaceTitleStyle}>
                {selectedDepartmentLabel}
              </h4>
              <p style={documentWorkspaceCopyStyle}>{selectedDepartmentDescription}</p>
            </div>

            <div style={documentSummaryCardStyle}>
              <strong style={documentSummaryValueStyle}>
                {totalDepartmentDocuments}
              </strong>
              <span style={documentSummaryLabelStyle}>
                Saved Document{totalDepartmentDocuments === 1 ? "" : "s"}
              </span>
            </div>
          </div>

          <div style={documentToolbarStyle}>
            <label style={{ ...fieldStyle, flex: "1 1 320px" }}>
              <span style={fieldLabelStyle}>
                {selectedDepartment
                  ? `Search ${selectedDepartment} documents`
                  : "Search department documents"}
              </span>
              <input
                type="text"
                value={documentSearchQuery}
                onChange={(event) => setDocumentSearchQuery(event.target.value)}
                style={inputStyle}
                disabled={!selectedDepartment}
                placeholder="Search by title, description, file name, or document type"
              />
            </label>

            <div style={filterSummaryStyle}>
              {selectedDepartment
                ? `Showing ${selectedDepartmentDocuments.length} of ${totalDepartmentDocuments} document${totalDepartmentDocuments === 1 ? "" : "s"} in ${selectedDepartment}.`
                : "Select or create a department to open its document library."}
            </div>
          </div>

          {isLoadingDocuments ? (
            <div style={emptyStateStyle}>Loading department documents...</div>
          ) : documentsErrorMessage ? (
            <div style={{ ...feedbackStyle, ...errorFeedbackStyle }}>
              {documentsErrorMessage}
            </div>
          ) : !selectedDepartment ? (
            <div style={emptyStateStyle}>
              {isAdmin
                ? "Create a department below, then upload documents to build out the document center."
                : "No department library is available yet."}
            </div>
          ) : selectedDepartmentDocuments.length ? (
            <div style={documentGridStyle}>
              {selectedDepartmentDocuments.map((item) => (
                <DocumentCard
                  key={item.id}
                  item={item}
                  isAdmin={isAdmin}
                  onEdit={handleEditDocument}
                  onDelete={handleDeleteDocument}
                />
              ))}
            </div>
          ) : (
            <div style={emptyStateStyle}>
              {documentSearchQuery.trim()
                ? `No ${selectedDepartment} documents match the current search.`
                : isAdmin
                  ? `No documents have been uploaded for ${selectedDepartment} yet. Use the admin controls below to add the first one.`
                  : `No documents have been uploaded for ${selectedDepartment} yet.`}
            </div>
          )}

          {isAdmin ? (
            <div style={adminPanelsGridStyle}>
              <div style={adminManagerPanelStyle}>
                <SectionTitle
                  eyebrow="Admin Controls"
                  title={
                    editingDepartmentId
                      ? "-Edit Department-"
                      : "-Manage Departments-"
                  }
                  as="h4"
                  titleStyle={panelTitleStyle}
                  descriptionStyle={sectionCopyStyle}
                  description={
                    editingDepartmentId
                      ? "Update the department name or description. Renaming a department will also update documents already assigned to it."
                      : "Create the departments your company actually uses, then keep descriptions current as teams evolve."
                  }
                />

                {departmentFeedback ? (
                  <div
                    style={{
                      ...feedbackStyle,
                      ...(departmentFeedback.type === "error"
                        ? errorFeedbackStyle
                        : successFeedbackStyle),
                    }}
                  >
                    {departmentFeedback.text}
                  </div>
                ) : null}

                <form onSubmit={handleDepartmentSubmit} style={adminFormStyle}>
                  <div style={adminFormGridStyle}>
                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Department Name</span>
                      <input
                        type="text"
                        value={departmentDraft.title}
                        onChange={(event) =>
                          handleDepartmentDraftChange("title", event.target.value)
                        }
                        style={inputStyle}
                        placeholder="Enter department name"
                      />
                    </label>

                    <label style={{ ...fieldStyle, gridColumn: "1 / -1" }}>
                      <span style={fieldLabelStyle}>Description</span>
                      <textarea
                        value={departmentDraft.description}
                        onChange={(event) =>
                          handleDepartmentDraftChange(
                            "description",
                            event.target.value,
                          )
                        }
                        style={textareaStyle}
                        placeholder="Describe the kinds of documents this department owns."
                      />
                    </label>
                  </div>

                  <div style={adminActionsStyle}>
                    {editingDepartmentId ? (
                      <button
                        type="button"
                        style={secondaryButtonStyle}
                        onClick={resetDepartmentEditor}
                        disabled={isSavingDepartment}
                      >
                        Cancel Edit
                      </button>
                    ) : null}

                    <button
                      type="submit"
                      style={primaryButtonStyle}
                      disabled={isSavingDepartment}
                    >
                      {isSavingDepartment
                        ? "Saving..."
                        : editingDepartmentId
                          ? "Save Department"
                          : "Add Department"}
                    </button>
                  </div>
                </form>

                <div style={departmentManagerListStyle}>
                  {categoryCards.length ? (
                    categoryCards.map((category) => (
                      <article
                        key={category.id || category.title}
                        style={departmentManagerItemStyle}
                      >
                        <div style={departmentManagerItemHeaderStyle}>
                          <div style={departmentManagerItemCopyStyle}>
                            <strong style={departmentManagerItemTitleStyle}>
                              {category.title}
                            </strong>
                            <span style={departmentManagerItemCountStyle}>
                              {category.count} document
                              {category.count === 1 ? "" : "s"}
                            </span>
                          </div>

                          <span
                            style={
                              category.count
                                ? departmentManagerActivePillStyle
                                : departmentManagerEmptyPillStyle
                            }
                          >
                            {category.count ? "Active" : "Empty"}
                          </span>
                        </div>

                        <p style={departmentManagerItemDescriptionStyle}>
                          {category.description ||
                            "No description has been added yet for this department."}
                        </p>

                        <div style={departmentManagerActionsStyle}>
                          <button
                            type="button"
                            style={secondaryButtonStyle}
                            onClick={() => handleSelectDepartment(category.title)}
                            disabled={isSavingDepartment}
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            style={secondaryButtonStyle}
                            onClick={() => handleEditDepartment(category)}
                            disabled={isSavingDepartment}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            style={dangerButtonStyle}
                            onClick={() => handleDeleteDepartment(category)}
                            disabled={isSavingDepartment}
                          >
                            Delete
                          </button>
                        </div>
                      </article>
                    ))
                  ) : (
                    <div style={emptyStateStyle}>
                      No departments have been created yet.
                    </div>
                  )}
                </div>
              </div>

              <div style={adminManagerPanelStyle}>
                <SectionTitle
                  eyebrow="Admin Controls"
                  title={
                    editingDocumentId
                      ? "-Edit Department Document-"
                      : "-Upload Department Document-"
                  }
                  as="h4"
                  titleStyle={panelTitleStyle}
                  descriptionStyle={sectionCopyStyle}
                  description={
                    editingDocumentId
                      ? "Update metadata, optionally replace the file, and save the revised department document."
                      : "Upload a new department document and assign it to the correct library so employees can open, print, or download it."
                  }
                />

                {documentFeedback ? (
                  <div
                    style={{
                      ...feedbackStyle,
                      ...(documentFeedback.type === "error"
                        ? errorFeedbackStyle
                        : successFeedbackStyle),
                    }}
                  >
                    {documentFeedback.text}
                  </div>
                ) : null}

                <form onSubmit={handleDocumentSubmit} style={adminFormStyle}>
                  <div style={adminFormGridStyle}>
                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Document Title</span>
                      <input
                        type="text"
                        value={documentDraft.title}
                        onChange={(event) =>
                          handleDocumentDraftChange("title", event.target.value)
                        }
                        style={inputStyle}
                        placeholder="Enter document title"
                      />
                    </label>

                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Department</span>
                      <select
                        value={documentDraft.department}
                        onChange={(event) =>
                          handleDocumentDraftChange(
                            "department",
                            event.target.value,
                          )
                        }
                        style={inputStyle}
                        disabled={!categoryCards.length}
                      >
                        {categoryCards.length ? (
                          categoryCards.map((category) => (
                            <option
                              key={category.id || category.title}
                              value={category.title}
                            >
                              {category.title}
                            </option>
                          ))
                        ) : (
                          <option value="">Create a department first</option>
                        )}
                      </select>
                    </label>

                    <label style={{ ...fieldStyle, gridColumn: "1 / -1" }}>
                      <span style={fieldLabelStyle}>Description</span>
                      <textarea
                        value={documentDraft.description}
                        onChange={(event) =>
                          handleDocumentDraftChange(
                            "description",
                            event.target.value,
                          )
                        }
                        style={textareaStyle}
                        placeholder="Add a short description so employees know what the document is for."
                      />
                    </label>

                    <label style={{ ...fieldStyle, gridColumn: "1 / -1" }}>
                      <span style={fieldLabelStyle}>
                        File Upload{" "}
                        {editingDocumentId
                          ? "(optional while editing metadata)"
                          : ""}
                      </span>
                      <input
                        type="file"
                        accept={acceptedDocumentTypes}
                        onChange={(event) =>
                          setSelectedDocumentFile(
                            event.target.files?.[0] || null,
                          )
                        }
                        style={fileInputStyle}
                      />
                      <span style={fieldHintStyle}>
                        {selectedDocumentFile
                          ? `Selected file: ${selectedDocumentFile.name}`
                          : editingDocumentId
                            ? "Leave this empty to keep the current file."
                            : categoryCards.length
                              ? "Upload PDFs, Word files, spreadsheets, presentations, images, or text documents."
                              : "Create a department first, then upload documents into it."}
                      </span>
                    </label>
                  </div>

                  <div style={adminActionsStyle}>
                    {editingDocumentId ? (
                      <button
                        type="button"
                        style={secondaryButtonStyle}
                        onClick={() => resetDocumentEditor(selectedDepartment)}
                        disabled={isSavingDocument}
                      >
                        Cancel Edit
                      </button>
                    ) : null}

                    <button
                      type="submit"
                      style={primaryButtonStyle}
                      disabled={isSavingDocument || !categoryCards.length}
                    >
                      {isSavingDocument
                        ? "Saving..."
                        : editingDocumentId
                          ? selectedDocumentFile
                            ? "Save Changes + Replace File"
                            : "Save Changes"
                          : "Upload Document"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <DocumentImpactTracker />

      <FormModal
        isOpen={Boolean(activeForm)}
        title={activeForm?.title}
        description={activeForm?.description}
        onClose={handleCloseForm}
      >
        {activeForm ? (
          <FormRenderer
            key={activeForm.id}
            definition={activeForm}
            onCancel={handleCloseForm}
            onSuccess={handleFormSuccess}
          />
        ) : null}
      </FormModal>
    </>
  );
}

const heroStyle = {
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  minHeight: "460px",
  backgroundSize: "cover",
  backgroundPosition: "center",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 20%, transparent)",
  borderRadius: "24px",
  padding: "28px",
  boxShadow: "0 24px 48px rgba(0, 0, 0, 0.25)",
  marginBottom: "24px",
};

const heroContentStyle = {
  width: "100%",
  maxWidth: "900px",
  display: "grid",
  justifyItems: "center",
  textAlign: "center",
  gap: "0",
  padding: "28px",
  background: "rgba(8,8,8,0.44)",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 14%, transparent)",
  borderRadius: "22px",
  backdropFilter: "blur(3px)",
};

const eyebrowStyle = {
  margin: 0,
  color: "var(--company-warning-color)",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
};

const heroTitleStyle = {
  margin: "14px 0 12px",
  color: "var(--company-text-color)",
  fontSize: "clamp(30px, 4vw, 44px)",
  lineHeight: 1.08,
};

const heroCopyStyle = {
  margin: 0,
  color: "#e5e7eb",
  fontSize: "16px",
  lineHeight: 1.7,
  maxWidth: "760px",
};

const heroDividerStyle = {
  width: "160px",
  height: "2px",
  margin: "18px auto 22px",
  background:
    "linear-gradient(90deg, var(--company-accent-color), var(--company-warning-color))",
  borderRadius: "999px",
};

const successBannerStyle = {
  background: "rgba(20,83,45,0.9)",
  border: "1px solid rgba(250,204,21,0.2)",
  color: "#ecfdf5",
  borderRadius: "18px",
  padding: "16px 18px",
  marginBottom: "24px",
  fontWeight: 700,
};

const sectionStyle = {
  background: "var(--company-panel-color)",
  border: "1px solid #242424",
  borderRadius: "22px",
  padding: "24px",
  marginBottom: "24px",
  boxShadow: "0 20px 40px rgba(0, 0, 0, 0.2)",
};

const sectionHeaderStyle = {
  marginBottom: "20px",
};

const sectionTitleStyle = {
  margin: "10px 0 0",
  color: "var(--company-text-color)",
  fontSize: "30px",
};

const panelTitleStyle = {
  margin: "10px 0 0",
  color: "var(--company-text-color)",
  fontSize: "24px",
};

const sectionCopyStyle = {};

const adminStatusBannerStyle = {
  background:
    "color-mix(in srgb, var(--company-accent-color) 18%, rgba(15,15,15,0.96))",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 18%, transparent)",
  color: "color-mix(in srgb, var(--company-warning-color) 78%, white 22%)",
  borderRadius: "18px",
  padding: "16px 18px",
  marginBottom: "20px",
  lineHeight: 1.7,
  fontWeight: 700,
};

const categoryGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
  gap: "16px",
};

const formsGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "16px",
};

const documentWorkspaceStyle = {
  display: "grid",
  gap: "20px",
  marginTop: "24px",
  background: "#111111",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 12%, transparent)",
  borderRadius: "22px",
  padding: "22px",
};

const documentWorkspaceHeaderStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "16px",
  alignItems: "center",
};

const documentWorkspaceCopyWrapStyle = {
  display: "grid",
  gap: "10px",
};

const selectedDepartmentPillStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "fit-content",
  background:
    "color-mix(in srgb, var(--company-accent-color) 14%, transparent)",
  border:
    "1px solid color-mix(in srgb, var(--company-accent-color) 24%, transparent)",
  color: "var(--company-accent-color)",
  borderRadius: "999px",
  padding: "7px 12px",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const documentWorkspaceTitleStyle = {
  margin: 0,
  color: "var(--company-text-color)",
  fontSize: "28px",
};

const documentWorkspaceCopyStyle = {
  margin: 0,
  color: "#d4d4d4",
  lineHeight: 1.7,
};

const documentSummaryCardStyle = {
  justifySelf: "end",
  display: "grid",
  gap: "6px",
  minWidth: "180px",
  background: "rgba(18,18,18,0.98)",
  border: "1px solid #2a2a2a",
  borderRadius: "18px",
  padding: "18px",
  textAlign: "center",
};

const documentSummaryValueStyle = {
  color: "var(--company-warning-color)",
  fontSize: "34px",
  lineHeight: 1,
};

const documentSummaryLabelStyle = {
  color: "var(--company-text-color)",
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  fontSize: "12px",
};

const documentToolbarStyle = {
  display: "flex",
  flexWrap: "wrap",
  gap: "16px",
  alignItems: "end",
};

const filterSummaryStyle = {
  minWidth: "220px",
  background: "rgba(18,18,18,0.98)",
  border: "1px solid #2a2a2a",
  borderRadius: "16px",
  padding: "16px",
  color: "var(--company-warning-color)",
  fontWeight: 700,
  lineHeight: 1.6,
};

const documentGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: "16px",
};

const adminManagerPanelStyle = {
  background: "rgba(12,12,12,0.98)",
  border:
    "1px solid color-mix(in srgb, var(--company-accent-color) 20%, transparent)",
  borderRadius: "22px",
  padding: "22px",
};

const adminPanelsGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
  gap: "20px",
};

const departmentManagerListStyle = {
  display: "grid",
  gap: "14px",
};

const departmentManagerItemStyle = {
  background: "rgba(17,17,17,0.98)",
  border: "1px solid #2b2b2b",
  borderRadius: "18px",
  padding: "18px",
  display: "grid",
  gap: "14px",
};

const departmentManagerItemHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "start",
  gap: "12px",
  flexWrap: "wrap",
};

const departmentManagerItemCopyStyle = {
  display: "grid",
  gap: "6px",
};

const departmentManagerItemTitleStyle = {
  color: "var(--company-text-color)",
  fontSize: "18px",
};

const departmentManagerItemCountStyle = {
  color: "var(--company-warning-color)",
  fontSize: "12px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const departmentManagerItemDescriptionStyle = {
  margin: 0,
  color: "#cfcfcf",
  lineHeight: 1.7,
};

const departmentManagerActivePillStyle = {
  background:
    "color-mix(in srgb, var(--company-warning-color) 14%, transparent)",
  border:
    "1px solid color-mix(in srgb, var(--company-warning-color) 24%, transparent)",
  color: "var(--company-warning-color)",
  borderRadius: "999px",
  padding: "6px 10px",
  fontSize: "11px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const departmentManagerEmptyPillStyle = {
  background:
    "color-mix(in srgb, var(--company-accent-color) 10%, transparent)",
  border:
    "1px solid color-mix(in srgb, var(--company-accent-color) 18%, transparent)",
  color: "#d4d4d4",
  borderRadius: "999px",
  padding: "6px 10px",
  fontSize: "11px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const departmentManagerActionsStyle = {
  display: "flex",
  flexWrap: "wrap",
  gap: "10px",
};

const feedbackStyle = {
  borderRadius: "16px",
  padding: "14px 16px",
  fontWeight: 700,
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

const adminFormStyle = {
  display: "grid",
  gap: "18px",
};

const adminFormGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "16px",
};

const fieldStyle = {
  display: "grid",
  gap: "8px",
};

const fieldLabelStyle = {
  color: "var(--company-text-color)",
  fontWeight: 700,
  fontSize: "14px",
};

const fieldHintStyle = {
  color: "#bdbdbd",
  fontSize: "13px",
  lineHeight: 1.6,
};

const inputStyle = {
  width: "100%",
  background: "#121212",
  color: "var(--company-text-color)",
  border: "1px solid #2c2c2c",
  borderRadius: "14px",
  padding: "13px 14px",
  fontSize: "15px",
  outline: "none",
  minHeight: "50px",
};

const textareaStyle = {
  ...inputStyle,
  minHeight: "140px",
  resize: "vertical",
};

const fileInputStyle = {
  ...inputStyle,
  padding: "11px 14px",
};

const adminActionsStyle = {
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
  color: "var(--company-text-color)",
  border: "1px solid #2a2a2a",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 700,
  cursor: "pointer",
};

const dangerButtonStyle = {
  background: "rgba(127,29,29,0.2)",
  color: "#fecaca",
  border: "1px solid rgba(239,68,68,0.24)",
  borderRadius: "14px",
  padding: "12px 18px",
  fontSize: "14px",
  fontWeight: 700,
  cursor: "pointer",
};

const emptyStateStyle = {
  background: "#111111",
  border: "1px dashed #3a3a3a",
  borderRadius: "18px",
  padding: "20px",
  color: "#bdbdbd",
  textAlign: "center",
  lineHeight: 1.7,
};
