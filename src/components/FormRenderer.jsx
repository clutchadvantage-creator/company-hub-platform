import { useState } from "react";

import { useCompanyProfile } from "../hooks/useCompanyProfile";
import FormLetterhead from "./FormLetterhead";
import SignaturePadField from "./SignaturePadField";
import { submitForm } from "../services/formsApi";
import { printFormDefinition } from "../utils/formPrint";

function buildInitialFieldValue(field) {
  if (field.type === "signature") {
    return field.defaultValue ?? "";
  }

  if (field.type === "checkbox") {
    return field.defaultValue ?? false;
  }

  if (field.type === "checkboxGroup") {
    return field.defaultValue ?? [];
  }

  if (field.type === "repeatable") {
    const rowCount = field.defaultRows ?? field.minRows ?? 1;

    return Array.from({ length: rowCount }, () => {
      return buildInitialRowValue(field.itemFields ?? []);
    });
  }

  return field.defaultValue ?? "";
}

function buildInitialRowValue(fields) {
  return fields.reduce((rowValues, field) => {
    rowValues[field.name] = buildInitialFieldValue(field);
    return rowValues;
  }, {});
}

function getFormSections(definition) {
  if (definition.sections?.length) {
    return definition.sections;
  }

  return [
    {
      id: `${definition.id}-default-section`,
      fields: definition.fields ?? [],
    },
  ];
}

function buildInitialValues(sections) {
  return sections.reduce((values, section) => {
    section.fields.forEach((field) => {
      values[field.name] = buildInitialFieldValue(field);
    });

    return values;
  }, {});
}

function normalizeOption(option) {
  if (typeof option === "string") {
    return {
      label: option,
      value: option,
    };
  }

  return option;
}

function validateCustomFields(sections, formData) {
  for (const section of sections) {
    for (const field of section.fields) {
      if (
        field.type === "checkboxGroup" &&
        field.required &&
        !(formData[field.name] ?? []).length
      ) {
        return `${field.label} requires at least one selection.`;
      }

      if (
        field.type === "signature" &&
        field.required &&
        !String(formData[field.name] || "").trim()
      ) {
        return `${field.label} is required before submitting this form.`;
      }
    }
  }

  return "";
}

export default function FormRenderer({ definition, onCancel, onSuccess }) {
  const { currentProfile } = useCompanyProfile();
  const sections = getFormSections(definition);
  const [formData, setFormData] = useState(() => buildInitialValues(sections));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleChange = (fieldName, value) => {
    setFormData((currentData) => ({
      ...currentData,
      [fieldName]: value,
    }));
  };

  const handleCheckboxChange = (fieldName, checked) => {
    handleChange(fieldName, checked);
  };

  const handleCheckboxGroupChange = (fieldName, optionValue, checked) => {
    setFormData((currentData) => {
      const currentValues = currentData[fieldName] ?? [];
      const nextValues = checked
        ? [...currentValues, optionValue]
        : currentValues.filter((value) => value !== optionValue);

      return {
        ...currentData,
        [fieldName]: nextValues,
      };
    });
  };

  const handleRepeatableRowChange = (fieldName, rowIndex, childFieldName, value) => {
    setFormData((currentData) => ({
      ...currentData,
      [fieldName]: (currentData[fieldName] ?? []).map((row, index) =>
        index === rowIndex
          ? {
              ...row,
              [childFieldName]: value,
            }
          : row,
      ),
    }));
  };

  const handleAddRepeatableRow = (field) => {
    setFormData((currentData) => ({
      ...currentData,
      [field.name]: [
        ...(currentData[field.name] ?? []),
        buildInitialRowValue(field.itemFields ?? []),
      ],
    }));
  };

  const handleRemoveRepeatableRow = (field, rowIndex) => {
    setFormData((currentData) => {
      const currentRows = currentData[field.name] ?? [];

      if (currentRows.length <= (field.minRows ?? 1)) {
        return currentData;
      }

      return {
        ...currentData,
        [field.name]: currentRows.filter((_, index) => index !== rowIndex),
      };
    });
  };

  const handlePrint = () => {
    const didOpenPrintWindow = printFormDefinition({
      definition,
      sections,
      formData,
      profile: currentProfile,
    });

    if (!didOpenPrintWindow) {
      setErrorMessage(
        "Unable to open the print window. Please allow pop-ups and try again.",
      );
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage("");

    const customFieldError = validateCustomFields(sections, formData);

    if (customFieldError) {
      setErrorMessage(customFieldError);
      setIsSubmitting(false);
      return;
    }

    try {
      const payload = definition.buildPayload
        ? definition.buildPayload(formData)
        : formData;
      const response = await submitForm(definition.title, payload);

      setFormData(buildInitialValues(sections));
      onSuccess(response.message || "Form submitted successfully.");
    } catch (error) {
      setErrorMessage(
        error.message || "Unable to submit the form right now. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <FormLetterhead formTitle={definition.title} />

      {sections.map((section) => (
        <section key={section.id} style={sectionStyle}>
          {section.title ? <h4 style={sectionTitleStyle}>{section.title}</h4> : null}
          {section.description ? (
            <p style={sectionDescriptionStyle}>{section.description}</p>
          ) : null}

          <div style={fieldsGridStyle}>
            {section.fields.map((field) => (
              <div
                key={field.name}
                style={{
                  display: "block",
                  gridColumn: getFieldGridColumn(field),
                }}
              >
                {renderField({
                  field,
                  formData,
                  handleChange,
                  handleCheckboxChange,
                  handleCheckboxGroupChange,
                  handleRepeatableRowChange,
                  handleAddRepeatableRow,
                  handleRemoveRepeatableRow,
                })}
              </div>
            ))}
          </div>
        </section>
      ))}

      {errorMessage ? <div style={errorStyle}>{errorMessage}</div> : null}

      <div style={actionsStyle}>
        <button type="button" style={cancelButtonStyle} onClick={onCancel}>
          Cancel
        </button>

        <button type="button" style={printButtonStyle} onClick={handlePrint}>
          Print Form
        </button>

        <button type="submit" style={submitButtonStyle} disabled={isSubmitting}>
          {isSubmitting ? "Submitting..." : "Submit Form"}
        </button>
      </div>
    </form>
  );
}

function renderField({
  field,
  formData,
  handleChange,
  handleCheckboxChange,
  handleCheckboxGroupChange,
  handleRepeatableRowChange,
  handleAddRepeatableRow,
  handleRemoveRepeatableRow,
}) {
  if (field.type === "checkbox") {
    return (
      <div>
        <span style={labelStyle}>
          {field.label}
          {field.required ? <span style={requiredStyle}> *</span> : null}
        </span>

        {field.note ? <p style={fieldNoteStyle}>{field.note}</p> : null}

        <label style={checkboxRowStyle}>
          <input
            type="checkbox"
            checked={Boolean(formData[field.name])}
            onChange={(event) =>
              handleCheckboxChange(field.name, event.target.checked)
            }
            required={field.required}
            style={checkboxInputStyle}
          />
          <span style={checkboxLabelStyle}>
            {field.checkboxLabel || field.label}
          </span>
        </label>
      </div>
    );
  }

  if (field.type === "signature") {
    return (
      <div>
        <span style={labelStyle}>
          {field.label}
          {field.required ? <span style={requiredStyle}> *</span> : null}
        </span>

        {field.note ? <p style={fieldNoteStyle}>{field.note}</p> : null}

        <SignaturePadField
          value={formData[field.name] || ""}
          onChange={(value) => handleChange(field.name, value)}
        />
      </div>
    );
  }

  if (field.type === "checkboxGroup") {
    const selectedValues = formData[field.name] ?? [];

    return (
      <div>
        <span style={labelStyle}>
          {field.label}
          {field.required ? <span style={requiredStyle}> *</span> : null}
        </span>

        <div style={choiceGroupStyle}>
          {field.options?.map((option) => {
            const normalizedOption = normalizeOption(option);

            return (
              <label key={normalizedOption.value} style={choiceChipStyle}>
                <input
                  type="checkbox"
                  checked={selectedValues.includes(normalizedOption.value)}
                  onChange={(event) =>
                    handleCheckboxGroupChange(
                      field.name,
                      normalizedOption.value,
                      event.target.checked,
                    )
                  }
                  style={choiceInputStyle}
                />
                <span>{normalizedOption.label}</span>
              </label>
            );
          })}
        </div>
      </div>
    );
  }

  if (field.type === "radio") {
    return (
      <div>
        <span style={labelStyle}>
          {field.label}
          {field.required ? <span style={requiredStyle}> *</span> : null}
        </span>

        <div style={choiceGroupStyle}>
          {field.options?.map((option, index) => {
            const normalizedOption = normalizeOption(option);

            return (
              <label key={normalizedOption.value} style={choiceChipStyle}>
                <input
                  type="radio"
                  name={field.name}
                  value={normalizedOption.value}
                  checked={formData[field.name] === normalizedOption.value}
                  onChange={(event) =>
                    handleChange(field.name, event.target.value)
                  }
                  required={field.required && index === 0 && !formData[field.name]}
                  style={choiceInputStyle}
                />
                <span>{normalizedOption.label}</span>
              </label>
            );
          })}
        </div>
      </div>
    );
  }

  if (field.type === "repeatable") {
    const rows = formData[field.name] ?? [];

    return (
      <div>
        <div style={repeatableHeaderStyle}>
          <div>
            <span style={labelStyle}>{field.label}</span>
            {field.note ? <p style={fieldNoteStyle}>{field.note}</p> : null}
          </div>

          <button
            type="button"
            style={addRowButtonStyle}
            onClick={() => handleAddRepeatableRow(field)}
          >
            {field.addLabel || "Add Row"}
          </button>
        </div>

        <div style={repeatableRowsStyle}>
          {rows.map((row, rowIndex) => (
            <div key={`${field.name}-${rowIndex}`} style={repeatableRowCardStyle}>
              <div style={repeatableRowHeaderStyle}>
                <strong style={repeatableRowTitleStyle}>
                  {field.itemLabel || "Row"} {rowIndex + 1}
                </strong>

                <button
                  type="button"
                  style={removeRowButtonStyle}
                  onClick={() => handleRemoveRepeatableRow(field, rowIndex)}
                  disabled={rows.length <= (field.minRows ?? 1)}
                >
                  Remove
                </button>
              </div>

              <div style={repeatableGridStyle}>
                {field.itemFields?.map((itemField) => (
                  <label
                    key={`${field.name}-${rowIndex}-${itemField.name}`}
                    htmlFor={`${field.name}-${rowIndex}-${itemField.name}`}
                    style={{
                      display: "block",
                      gridColumn: getFieldGridColumn(itemField),
                    }}
                  >
                    <span style={labelStyle}>
                      {itemField.label}
                      {itemField.required ? (
                        <span style={requiredStyle}> *</span>
                      ) : null}
                    </span>

                    {renderSimpleInputControl({
                      field: itemField,
                      value: row[itemField.name],
                      inputId: `${field.name}-${rowIndex}-${itemField.name}`,
                      onValueChange: (value) =>
                        handleRepeatableRowChange(
                          field.name,
                          rowIndex,
                          itemField.name,
                          value,
                        ),
                    })}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <label htmlFor={field.name} style={{ display: "block" }}>
      <span style={labelStyle}>
        {field.label}
        {field.required ? <span style={requiredStyle}> *</span> : null}
      </span>

      {field.note ? <p style={fieldNoteStyle}>{field.note}</p> : null}

      {renderSimpleInputControl({
        field,
        value: formData[field.name],
        inputId: field.name,
        onValueChange: (value) => handleChange(field.name, value),
      })}
    </label>
  );
}

function renderSimpleInputControl({ field, value, inputId, onValueChange }) {
  const sharedProps = {
    id: inputId,
    name: inputId,
    value,
    onChange: (event) => onValueChange(event.target.value),
    required: field.required,
    placeholder: field.placeholder,
    style: inputStyle,
  };

  if (field.type === "textarea") {
    return <textarea {...sharedProps} rows={field.rows ?? 4} />;
  }

  if (field.type === "select") {
    return (
      <select {...sharedProps}>
        <option value="">{field.placeholder || "Select an option"}</option>
        {field.options?.map((option) => {
          const normalizedOption = normalizeOption(option);

          return (
            <option key={normalizedOption.value} value={normalizedOption.value}>
              {normalizedOption.label}
            </option>
          );
        })}
      </select>
    );
  }

  return <input {...sharedProps} type={field.type} />;
}

function getFieldGridColumn(field) {
  if (
    field.fullWidth ||
    field.type === "textarea" ||
    field.type === "repeatable" ||
    field.type === "signature"
  ) {
    return "1 / -1";
  }

  return "auto";
}

const sectionStyle = {
  background: "rgba(14,14,14,0.92)",
  border: "1px solid #242424",
  borderRadius: "18px",
  padding: "20px",
  marginBottom: "18px",
};

const sectionTitleStyle = {
  margin: "0 0 8px",
  color: "var(--company-text-color)",
  fontSize: "22px",
};

const sectionDescriptionStyle = {
  margin: "0 0 18px",
  color: "#bdbdbd",
  lineHeight: 1.6,
};

const fieldsGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "16px",
};

const labelStyle = {
  display: "block",
  marginBottom: "8px",
  color: "var(--company-text-color)",
  fontWeight: 700,
  fontSize: "14px",
};

const fieldNoteStyle = {
  margin: "0 0 10px",
  color: "#d4d4d4",
  fontSize: "13px",
  lineHeight: 1.6,
};

const requiredStyle = {
  color: "var(--company-warning-color)",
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
  color: "var(--company-text-color)",
  lineHeight: 1.6,
};

const choiceGroupStyle = {
  display: "flex",
  flexWrap: "wrap",
  gap: "10px",
};

const choiceChipStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  background: "#111111",
  border: "1px solid #2a2a2a",
  borderRadius: "999px",
  padding: "10px 14px",
  color: "var(--company-text-color)",
  cursor: "pointer",
};

const choiceInputStyle = {
  accentColor: "var(--company-accent-color)",
};

const repeatableHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: "12px",
  flexWrap: "wrap",
  marginBottom: "14px",
};

const addRowButtonStyle = {
  background: "var(--company-primary-color)",
  color: "var(--company-secondary-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "12px",
  padding: "10px 14px",
  fontWeight: 700,
  cursor: "pointer",
};

const repeatableRowsStyle = {
  display: "grid",
  gap: "14px",
};

const repeatableRowCardStyle = {
  background: "#101010",
  border: "1px solid #242424",
  borderRadius: "16px",
  padding: "16px",
};

const repeatableRowHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  alignItems: "center",
  flexWrap: "wrap",
  marginBottom: "14px",
};

const repeatableRowTitleStyle = {
  color: "var(--company-warning-color)",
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

const repeatableGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
  gap: "14px",
};

const errorStyle = {
  marginTop: "18px",
  background: "rgba(127,29,29,0.28)",
  border: "1px solid rgba(239,68,68,0.32)",
  color: "#fecaca",
  borderRadius: "14px",
  padding: "14px 16px",
};

const actionsStyle = {
  display: "flex",
  justifyContent: "flex-end",
  gap: "12px",
  marginTop: "24px",
  flexWrap: "wrap",
};

const cancelButtonStyle = {
  background: "#171717",
  color: "var(--company-text-color)",
  border: "1px solid #2c2c2c",
  borderRadius: "14px",
  padding: "12px 18px",
  fontWeight: 700,
  cursor: "pointer",
};

const printButtonStyle = {
  background: "#0f172a",
  color: "var(--company-text-color)",
  border: "1px solid color-mix(in srgb, var(--company-warning-color) 34%, transparent)",
  borderRadius: "14px",
  padding: "12px 18px",
  fontWeight: 800,
  cursor: "pointer",
};

const submitButtonStyle = {
  background: "var(--company-primary-color)",
  color: "var(--company-secondary-color)",
  border: "1px solid var(--company-accent-color)",
  borderRadius: "14px",
  padding: "12px 18px",
  fontWeight: 800,
  cursor: "pointer",
};
