import { buildFormBranding } from "./formBranding";
import {
  DEFAULT_COMPANY_PROFILE,
  normalizeCompanyProfile,
} from "../services/companyProfilesApi";

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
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

function normalizeDisplayValue(value) {
  if (Array.isArray(value)) {
    return value.join(", ");
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  return String(value ?? "").trim();
}

function isSignatureValue(value) {
  return typeof value === "string" && /^data:image\/[a-z0-9.+-]+;base64,/i.test(value);
}

function getFieldValueMarkup(field, value) {
  if (field.type === "signature") {
    if (isSignatureValue(value)) {
      return `
        <div class="signature-box">
          <img src="${value}" alt="${escapeHtml(field.label)}" class="signature-image" />
        </div>
      `;
    }

    return '<div class="signature-box blank-signature"></div>';
  }

  if (field.type === "checkbox") {
    return `
      <div class="choice-line">
        <span class="choice-box">${value ? "X" : ""}</span>
        <span>${escapeHtml(field.checkboxLabel || field.label)}</span>
      </div>
    `;
  }

  if (field.type === "checkboxGroup") {
    const selectedValues = Array.isArray(value) ? value : [];

    return `
      <div class="choice-stack">
        ${(field.options ?? [])
          .map((option) => {
            const normalizedOption = normalizeOption(option);

            return `
              <div class="choice-line">
                <span class="choice-box">${
                  selectedValues.includes(normalizedOption.value) ? "X" : ""
                }</span>
                <span>${escapeHtml(normalizedOption.label)}</span>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  if (field.type === "radio") {
    return `
      <div class="choice-stack">
        ${(field.options ?? [])
          .map((option) => {
            const normalizedOption = normalizeOption(option);

            return `
              <div class="choice-line">
                <span class="choice-box">${
                  value === normalizedOption.value ? "X" : ""
                }</span>
                <span>${escapeHtml(normalizedOption.label)}</span>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  if (field.type === "repeatable") {
    const rows = Array.isArray(value) ? value : [];
    const rowsToPrint = rows.length ? rows : [{}];

    return `
      <div class="repeatable-stack">
        ${rowsToPrint
          .map(
            (row, index) => `
              <div class="repeatable-card">
                <div class="repeatable-title">${
                  escapeHtml(field.itemLabel || "Entry")
                } ${index + 1}</div>
                <div class="repeatable-grid">
                  ${(field.itemFields ?? [])
                    .map((itemField) =>
                      renderFieldMarkup(itemField, row?.[itemField.name] ?? ""),
                    )
                    .join("")}
                </div>
              </div>
            `,
          )
          .join("")}
      </div>
    `;
  }

  const displayValue = normalizeDisplayValue(value);
  const extraClass =
    field.type === "textarea" || field.fullWidth ? " field-value textarea-value" : " field-value";

  return displayValue
    ? `<div class="${extraClass.trim()}">${escapeHtml(displayValue)}</div>`
    : `<div class="${extraClass.trim()}"></div>`;
}

function renderFieldMarkup(field, value) {
  const fullWidth =
    field.fullWidth ||
    field.type === "textarea" ||
    field.type === "repeatable" ||
    field.type === "signature";

  return `
    <div class="field ${fullWidth ? "field-full" : ""}">
      <div class="field-label">
        ${escapeHtml(field.label)}${field.required ? '<span class="required"> *</span>' : ""}
      </div>
      ${field.note ? `<div class="field-note">${escapeHtml(field.note)}</div>` : ""}
      ${getFieldValueMarkup(field, value)}
    </div>
  `;
}

function renderSectionMarkup(section, formData) {
  return `
    <section class="section-card">
      ${
        section.title
          ? `<h2 class="section-title">${escapeHtml(section.title)}</h2>`
          : ""
      }
      ${
        section.description
          ? `<p class="section-description">${escapeHtml(section.description)}</p>`
          : ""
      }
      <div class="fields-grid">
        ${(section.fields ?? [])
          .map((field) => renderFieldMarkup(field, formData[field.name]))
          .join("")}
      </div>
    </section>
  `;
}

function waitForDocumentImages(documentRef) {
  const images = Array.from(documentRef.images ?? []);

  return Promise.all(
    images.map((image) => {
      if (image.complete) {
        return Promise.resolve();
      }

      return new Promise((resolve) => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
      });
    }),
  );
}

export function printFormDefinition({ definition, sections, formData, profile }) {
  if (typeof document === "undefined") {
    return false;
  }

  const formBranding = buildFormBranding(profile);
  const themeProfile = normalizeCompanyProfile(profile || DEFAULT_COMPANY_PROFILE);
  const documentTitle = `${formBranding.companyName} - ${definition.title}`;
  const logoMarkup = formBranding.logoUrl
    ? `
        <div class="logo-wrap">
          <img src="${formBranding.logoUrl}" alt="${escapeHtml(formBranding.companyName)} logo" class="logo-image" />
        </div>
      `
    : "";

  const html = `
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${escapeHtml(documentTitle)}</title>
        <style>
          :root {
            color-scheme: light;
          }

          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            padding: 28px;
            font-family: "Segoe UI", Arial, sans-serif;
            color: #111827;
            background: #ffffff;
          }

          .letterhead {
            border: 2px solid ${themeProfile.primaryColor};
            border-radius: 18px;
            padding: 20px;
            margin-bottom: 18px;
          }

          .letterhead-top {
            display: grid;
            grid-template-columns: auto minmax(0, 1fr);
            gap: 16px;
            align-items: center;
          }

          .logo-wrap {
            width: 94px;
            height: 94px;
            display: flex;
            align-items: center;
            justify-content: center;
            border: 1px solid #d1d5db;
            border-radius: 16px;
            padding: 10px;
          }

          .logo-image {
            display: block;
            width: 100%;
            height: 100%;
            object-fit: contain;
          }

          .eyebrow {
            margin: 0;
            color: ${themeProfile.accentColor};
            font-size: 12px;
            font-weight: 800;
            letter-spacing: 0.12em;
            text-transform: uppercase;
          }

          .hub-title {
            margin: 10px 0 8px;
            font-size: 30px;
            line-height: 1.1;
          }

          .subtitle {
            margin: 0;
            color: #4b5563;
            line-height: 1.6;
          }

          .form-banner {
            margin-top: 18px;
            padding-top: 16px;
            border-top: 1px solid ${themeProfile.warningColor};
          }

          .form-label {
            color: ${themeProfile.accentColor};
            font-size: 12px;
            font-weight: 800;
            letter-spacing: 0.12em;
            text-transform: uppercase;
          }

          .form-title {
            margin: 8px 0 0;
            font-size: 24px;
            font-weight: 800;
            line-height: 1.3;
          }

          .section-card {
            border: 1px solid #d1d5db;
            border-radius: 18px;
            padding: 18px;
            margin-bottom: 16px;
            page-break-inside: avoid;
          }

          .section-title {
            margin: 0 0 8px;
            font-size: 22px;
          }

          .section-description {
            margin: 0 0 16px;
            color: #4b5563;
            line-height: 1.6;
          }

          .fields-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 16px;
          }

          .field {
            display: grid;
            gap: 8px;
            min-width: 0;
          }

          .field-full {
            grid-column: 1 / -1;
          }

          .field-label {
            font-size: 13px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.04em;
          }

          .required {
            color: ${themeProfile.accentColor};
          }

          .field-note {
            color: #4b5563;
            font-size: 12px;
            line-height: 1.55;
          }

          .field-value {
            min-height: 42px;
            border: 1px solid #9ca3af;
            border-radius: 12px;
            padding: 11px 12px;
            white-space: pre-wrap;
            line-height: 1.55;
          }

          .textarea-value {
            min-height: 110px;
          }

          .choice-stack {
            display: grid;
            gap: 8px;
          }

          .choice-line {
            display: flex;
            align-items: center;
            gap: 10px;
            min-height: 32px;
          }

          .choice-box {
            width: 20px;
            height: 20px;
            border: 1px solid #111827;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-weight: 800;
            flex-shrink: 0;
          }

          .signature-box {
            min-height: 150px;
            border: 1px solid #9ca3af;
            border-radius: 14px;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 10px;
          }

          .blank-signature::after {
            content: "";
            display: block;
            width: 100%;
            border-bottom: 1px solid #374151;
            margin-top: 70px;
          }

          .signature-image {
            max-width: 100%;
            max-height: 140px;
            object-fit: contain;
          }

          .repeatable-stack {
            display: grid;
            gap: 12px;
          }

          .repeatable-card {
            border: 1px solid #d1d5db;
            border-radius: 14px;
            padding: 14px;
          }

          .repeatable-title {
            margin-bottom: 12px;
            color: ${themeProfile.accentColor};
            font-size: 12px;
            font-weight: 800;
            letter-spacing: 0.1em;
            text-transform: uppercase;
          }

          .repeatable-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 14px;
          }

          @media print {
            body {
              padding: 0;
            }
          }
        </style>
      </head>
      <body>
        <section class="letterhead">
          <div class="letterhead-top">
            ${logoMarkup}
            <div>
              <p class="eyebrow">${escapeHtml(formBranding.companyName)}</p>
              <h1 class="hub-title">${escapeHtml(formBranding.letterheadTitle)}</h1>
              <p class="subtitle">${escapeHtml(formBranding.letterheadSubtitle)}</p>
            </div>
          </div>
          <div class="form-banner">
            <div class="form-label">Form</div>
            <h2 class="form-title">${escapeHtml(definition.title)}</h2>
          </div>
        </section>
        ${sections.map((section) => renderSectionMarkup(section, formData)).join("")}
      </body>
    </html>
  `;

  const printFrame = document.createElement("iframe");
  printFrame.setAttribute("title", `${documentTitle} Print Frame`);
  printFrame.style.position = "fixed";
  printFrame.style.right = "0";
  printFrame.style.bottom = "0";
  printFrame.style.width = "0";
  printFrame.style.height = "0";
  printFrame.style.border = "0";
  printFrame.style.opacity = "0";
  printFrame.style.pointerEvents = "none";

  const cleanup = () => {
    window.setTimeout(() => {
      if (printFrame.parentNode) {
        printFrame.parentNode.removeChild(printFrame);
      }
    }, 400);
  };

  printFrame.addEventListener(
    "load",
    () => {
      const frameWindow = printFrame.contentWindow;
      const frameDocument = printFrame.contentDocument;

      if (!frameWindow || !frameDocument) {
        cleanup();
        return;
      }

      const handleAfterPrint = () => {
        cleanup();
      };

      frameWindow.addEventListener("afterprint", handleAfterPrint, { once: true });

      waitForDocumentImages(frameDocument).then(() => {
        window.setTimeout(() => {
          frameWindow.focus();
          frameWindow.print();

          // Fallback cleanup for browsers that do not reliably fire afterprint.
          window.setTimeout(cleanup, 2000);
        }, 200);
      });
    },
    { once: true },
  );

  document.body.appendChild(printFrame);
  printFrame.srcdoc = html;
  return true;
}
