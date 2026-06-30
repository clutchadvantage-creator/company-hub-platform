const departmentOptions = [
  "Production",
  "Safety",
  "Quality",
  "Maintenance",
  "Human Resources",
  "Engineering",
  "Management",
];

const yesNoOptions = ["Yes", "No"];
const shiftOptions = ["1st Shift", "2nd Shift", "3rd Shift", "Other"];
const incidentTypeOptions = [
  "Injury",
  "Property",
  "Near Miss",
  "Chemical Spill",
  "Recordable",
];

const employeeInjuryAcknowledgement =
  "I hereby certify the information disclosed is true and accurate. I understand the fraudulent filing of a worker compensation claim is unlawful and subject to punishment by law and is grounds for separation from employment.";
const standardSignatureInstruction =
  "Sign in the box using your mouse, finger, or stylus before submitting this form digitally.";
const standardSignatureAcknowledgement =
  "I acknowledge this electronic signature and certify that the information in this submission is true and accurate to the best of my knowledge.";

function joinName(parts) {
  return parts
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildActionItemFields() {
  return [
    {
      name: "action",
      label: "Action",
      type: "text",
      placeholder: "Enter action item",
      required: true,
    },
    {
      name: "assignedTo",
      label: "Assigned To",
      type: "text",
      placeholder: "Enter responsible person",
    },
    {
      name: "targetCompletionDate",
      label: "Target Completion Date",
      type: "date",
    },
    {
      name: "actualCompletionDate",
      label: "Actual Completion Date",
      type: "date",
    },
  ];
}

function buildSignatureFields(prefix, label) {
  return [
    {
      name: `${prefix}PrintedName`,
      label: `${label} Printed Name`,
      type: "text",
      placeholder: `Enter ${label.toLowerCase()} printed name`,
    },
    {
      name: `${prefix}Signature`,
      label: `${label} Signature`,
      type: "signature",
      note: standardSignatureInstruction,
      fullWidth: true,
    },
    {
      name: `${prefix}Date`,
      label: `${label} Date`,
      type: "date",
    },
    {
      name: `${prefix}Acknowledgement`,
      label: `${label} Signature / Acknowledgement`,
      type: "checkbox",
      checkboxLabel: "I acknowledge this signature electronically.",
      note: standardSignatureAcknowledgement,
      fullWidth: true,
    },
  ];
}

function buildEmployeeSignOffSection(sectionId) {
  return {
    id: sectionId,
    title: "Employee Sign-Off",
    description:
      "Add your digital signature before submitting this form so the request is signed and saved electronically.",
    fields: [
      {
        name: "employeeSignature",
        label: "Employee Signature",
        type: "signature",
        note: standardSignatureInstruction,
        required: true,
        fullWidth: true,
      },
      {
        name: "employeeSignedDate",
        label: "Date",
        type: "date",
        required: true,
      },
      {
        name: "employeeSignatureAcknowledgement",
        label: "Electronic Signature Acknowledgement",
        type: "checkbox",
        checkboxLabel: standardSignatureAcknowledgement,
        required: true,
        fullWidth: true,
      },
    ],
  };
}

export const documentFormDefinitions = [
  {
    id: "time-off-request",
    title: "Time Off Request",
    description:
      "Submit vacation, appointment, or planned absence requests without paper routing.",
    sections: [
      {
        id: "time-off-request-details",
        title: "Request Details",
        fields: [
          {
            name: "employeeName",
            label: "Employee Name",
            type: "text",
            placeholder: "Enter employee name",
            required: true,
          },
          {
            name: "department",
            label: "Department",
            type: "select",
            placeholder: "Select department",
            options: departmentOptions,
            required: true,
          },
          {
            name: "startDate",
            label: "Start Date",
            type: "date",
            required: true,
          },
          {
            name: "endDate",
            label: "End Date",
            type: "date",
            required: true,
          },
          {
            name: "reason",
            label: "Reason",
            type: "textarea",
            placeholder: "Share the reason for your time off request",
            rows: 4,
            required: true,
          },
        ],
      },
      buildEmployeeSignOffSection("time-off-sign-off"),
    ],
  },
  {
    id: "maintenance-request",
    title: "Maintenance Request",
    description:
      "Report machine issues, downtime concerns, or service needs directly to the maintenance team.",
    sections: [
      {
        id: "maintenance-request-details",
        title: "Request Details",
        fields: [
          {
            name: "employeeName",
            label: "Employee Name",
            type: "text",
            placeholder: "Enter employee name",
            required: true,
          },
          {
            name: "department",
            label: "Department",
            type: "select",
            placeholder: "Select department",
            options: departmentOptions,
            required: true,
          },
          {
            name: "equipment",
            label: "Equipment",
            type: "text",
            placeholder: "Press, saw, crane, line, or asset name",
            required: true,
          },
          {
            name: "location",
            label: "Location",
            type: "text",
            placeholder: "Cell, line, or area",
            required: true,
          },
          {
            name: "problemDescription",
            label: "Problem Description",
            type: "textarea",
            placeholder: "Describe the issue, symptoms, and urgency",
            rows: 4,
            required: true,
          },
        ],
      },
      buildEmployeeSignOffSection("maintenance-request-sign-off"),
    ],
  },
  {
    id: "safety-concern",
    title: "Safety Concern / Near Miss",
    description:
      "Capture hazards, unsafe conditions, or near misses before they become incidents.",
    sections: [
      {
        id: "safety-concern-details",
        title: "Concern Details",
        fields: [
          {
            name: "employeeName",
            label: "Employee Name",
            type: "text",
            placeholder: "Enter employee name",
            required: true,
          },
          {
            name: "department",
            label: "Department",
            type: "select",
            placeholder: "Select department",
            options: departmentOptions,
            required: true,
          },
          {
            name: "concernDescription",
            label: "Concern Description",
            type: "textarea",
            placeholder: "Describe the safety concern or near miss in detail",
            rows: 5,
            required: true,
          },
        ],
      },
      buildEmployeeSignOffSection("safety-concern-sign-off"),
    ],
  },
  {
    id: "employee-injury-report",
    title: "Employee Injury Report",
    description:
      "Complete the full digital employee injury report with the same information captured on the FROI paperwork.",
    buildPayload: (formData) => ({
      ...formData,
      employeeName: joinName([
        formData.employeeFirstName,
        formData.employeeMiddleInitial,
        formData.employeeLastName,
      ]),
      department: formData.departmentRegularlyWorked,
    }),
    sections: [
      {
        id: "personal-information",
        title: "Personal Information",
        fields: [
          {
            name: "employeeFirstName",
            label: "First Name",
            type: "text",
            placeholder: "Enter first name",
            required: true,
          },
          {
            name: "employeeMiddleInitial",
            label: "Middle Initial",
            type: "text",
            placeholder: "MI",
          },
          {
            name: "employeeLastName",
            label: "Last Name",
            type: "text",
            placeholder: "Enter last name",
            required: true,
          },
          {
            name: "addressStreet",
            label: "Street Address",
            type: "text",
            placeholder: "Enter street address",
            fullWidth: true,
          },
          {
            name: "addressCity",
            label: "City",
            type: "text",
            placeholder: "Enter city",
          },
          {
            name: "addressState",
            label: "State",
            type: "text",
            placeholder: "Enter state",
          },
          {
            name: "addressZipCode",
            label: "Zip Code",
            type: "text",
            placeholder: "Enter zip code",
          },
          {
            name: "homeTelephoneNumber",
            label: "Home Telephone Number",
            type: "tel",
            placeholder: "Enter phone number",
          },
          {
            name: "dateOfBirth",
            label: "Date of Birth",
            type: "date",
          },
          {
            name: "dateOfHire",
            label: "Date of Hire",
            type: "date",
          },
          {
            name: "hoursWorkedPerDay",
            label: "Hours Worked Per Day",
            type: "number",
            placeholder: "Enter daily hours",
          },
          {
            name: "hoursWorkedPerWeek",
            label: "Hours Worked Per Week",
            type: "number",
            placeholder: "Enter weekly hours",
          },
          {
            name: "occupationJobTitle",
            label: "Occupation / Job Title",
            type: "text",
            placeholder: "Enter occupation or job title",
          },
          {
            name: "departmentRegularlyWorked",
            label: "Department Regularly Worked",
            type: "select",
            placeholder: "Select department",
            options: departmentOptions,
            required: true,
          },
        ],
      },
      {
        id: "injury-details",
        title: "Injury Details",
        fields: [
          {
            name: "dateOfInjury",
            label: "Date of Injury",
            type: "date",
            required: true,
          },
          {
            name: "timeOfInjury",
            label: "Time of Injury",
            type: "time",
            required: true,
          },
          {
            name: "timeShiftBegan",
            label: "Time Shift Began",
            type: "time",
          },
          {
            name: "jobFunctionAtTimeOfInjury",
            label: "Job Function at Time of Injury",
            type: "text",
            placeholder: "Describe job function",
          },
          {
            name: "injuryLocation",
            label: "Where did the injury occur?",
            type: "text",
            placeholder: "Enter injury location",
            fullWidth: true,
            required: true,
          },
          {
            name: "injuryOccurredDetails",
            label: "Describe in detail how the injury occurred",
            type: "textarea",
            placeholder: "Describe in detail how the injury occurred",
            rows: 5,
            required: true,
          },
          {
            name: "bodyPartSideInjured",
            label: "Body Part / Side Injured",
            type: "text",
            placeholder: "Enter body part and side injured",
            required: true,
          },
          {
            name: "similarInjuries",
            label: "Have you had similar injuries?",
            type: "radio",
            options: yesNoOptions,
          },
          {
            name: "similarInjuriesDetails",
            label: "If yes, describe and provide dates",
            type: "textarea",
            placeholder: "Describe similar injuries and dates",
            rows: 4,
          },
        ],
      },
      {
        id: "certification",
        title: "Certification",
        fields: [
          {
            name: "certificationPrintedName",
            label: "Printed Name",
            type: "text",
            placeholder: "Enter printed name",
            required: true,
          },
          {
            name: "certificationSignature",
            label: "Signature",
            type: "signature",
            note: standardSignatureInstruction,
            required: true,
            fullWidth: true,
          },
          {
            name: "certificationDate",
            label: "Date",
            type: "date",
            required: true,
          },
          {
            name: "certificationAcknowledgement",
            label: "Signature / Acknowledgement",
            type: "checkbox",
            checkboxLabel:
              "I acknowledge and certify this injury report electronically.",
            note: employeeInjuryAcknowledgement,
            required: true,
            fullWidth: true,
          },
        ],
      },
    ],
  },
  {
    id: "incident-investigation",
    title: "Incident Investigation",
    description:
      "Capture the full investigation record, root cause review, and corrective actions for an incident.",
    buildPayload: (formData) => ({
      ...formData,
      employeeName: formData.personInvolvedName,
      department: formData.departmentWorkingFor,
    }),
    sections: [
      {
        id: "top-info",
        title: "Top Info",
        fields: [
          {
            name: "dateOpened",
            label: "Date Opened",
            type: "date",
          },
          {
            name: "dateClosed",
            label: "Date Closed",
            type: "date",
          },
        ],
      },
      {
        id: "person-involved",
        title: "Person Involved",
        fields: [
          {
            name: "personInvolvedName",
            label: "Name",
            type: "text",
            placeholder: "Enter employee name",
            required: true,
          },
          {
            name: "employeeNumber",
            label: "Employee Number",
            type: "text",
            placeholder: "Enter employee number",
          },
          {
            name: "shift",
            label: "Shift",
            type: "select",
            placeholder: "Select shift",
            options: shiftOptions,
          },
          {
            name: "departmentWorkingFor",
            label: "Department Working For",
            type: "select",
            placeholder: "Select department",
            options: departmentOptions,
            required: true,
          },
        ],
      },
      {
        id: "general-information",
        title: "General Information",
        fields: [
          {
            name: "incidentTypes",
            label: "Incident Type",
            type: "checkboxGroup",
            options: incidentTypeOptions,
            required: true,
          },
          {
            name: "dateOfIncident",
            label: "Date of Incident",
            type: "date",
            required: true,
          },
          {
            name: "timeOfIncident",
            label: "Time",
            type: "time",
          },
          {
            name: "specificLocationOfIncident",
            label: "Specific Location of Incident",
            type: "text",
            placeholder: "Enter specific location",
            fullWidth: true,
            required: true,
          },
          {
            name: "dateReported",
            label: "Date Reported",
            type: "date",
          },
          {
            name: "requiredPPE",
            label: "Required PPE",
            type: "text",
            placeholder: "List required PPE",
          },
          {
            name: "ppeWorn",
            label: "PPE Worn?",
            type: "radio",
            options: yesNoOptions,
          },
          {
            name: "safeguardsInPlace",
            label: "Were safeguards or safety equipment in place?",
            type: "radio",
            options: yesNoOptions,
            fullWidth: true,
          },
          {
            name: "assetNumber",
            label: "Asset Number",
            type: "text",
            placeholder: "Enter asset number",
          },
          {
            name: "toolingDescription",
            label: "Tooling Description",
            type: "text",
            placeholder: "Describe tooling",
          },
          {
            name: "chemicalName",
            label: "Chemical Name",
            type: "text",
            placeholder: "Enter chemical name",
          },
        ],
      },
      {
        id: "injury",
        title: "Injury",
        fields: [
          {
            name: "injuryIllnessType",
            label: "Type of Injury / Illness",
            type: "text",
            placeholder: "Enter injury or illness type",
          },
          {
            name: "bodyPartsInjured",
            label: "Body Part(s) Injured",
            type: "text",
            placeholder: "Enter body parts injured",
          },
        ],
      },
      {
        id: "property-damage",
        title: "Property Damage",
        fields: [
          {
            name: "propertyMaterialDamaged",
            label: "Property / Material Damaged",
            type: "text",
            placeholder: "Enter damaged property or material",
          },
          {
            name: "objectSubstanceInflictingDamage",
            label: "Object / Substance Inflicting Damage",
            type: "text",
            placeholder: "Enter object or substance",
          },
          {
            name: "damageDetails",
            label: "Damage Details",
            type: "textarea",
            placeholder: "Describe the damage",
            rows: 4,
          },
          {
            name: "approximateCost",
            label: "Approximate Cost",
            type: "text",
            placeholder: "Enter approximate cost",
          },
        ],
      },
      {
        id: "incident-narrative",
        title: "Incident Narrative",
        fields: [
          {
            name: "employeeDescriptionOfWhatHappened",
            label: "Employee Description of What Happened",
            type: "textarea",
            placeholder: "Enter the employee description of what happened",
            rows: 5,
            required: true,
          },
          {
            name: "witnessStatement",
            label: "Witness Statement",
            type: "textarea",
            placeholder: "Enter witness statement",
            rows: 4,
          },
          {
            name: "positiveBehaviorsDemonstrated",
            label: "Positive Behaviors Demonstrated",
            type: "textarea",
            placeholder: "Enter positive behaviors demonstrated",
            rows: 4,
          },
        ],
      },
      {
        id: "root-cause-analysis",
        title: "Root Cause Analysis",
        fields: [
          {
            name: "rootCauseAnalysis",
            label: "Root Cause Analysis / 5 Why Process",
            type: "textarea",
            placeholder: "Document the root cause analysis and 5 Why process",
            rows: 5,
            required: true,
          },
        ],
      },
      {
        id: "preventative-action-items",
        title: "Preventative Action Items",
        fields: [
          {
            name: "immediateActions",
            label: "Immediate Actions",
            type: "repeatable",
            addLabel: "Add Immediate Action",
            itemLabel: "Immediate Action Item",
            itemFields: buildActionItemFields(),
            defaultRows: 1,
            minRows: 1,
          },
          {
            name: "recurrencePreventionActions",
            label: "Recurrence Prevention Actions",
            type: "repeatable",
            addLabel: "Add Prevention Action",
            itemLabel: "Prevention Action Item",
            itemFields: buildActionItemFields(),
            defaultRows: 1,
            minRows: 1,
          },
        ],
      },
      {
        id: "signatures",
        title: "Signatures",
        fields: [
          ...buildSignatureFields("employee", "Employee"),
          ...buildSignatureFields("witness", "Witness"),
          ...buildSignatureFields("supervisor", "Supervisor"),
          ...buildSignatureFields("safety", "Safety"),
          ...buildSignatureFields("humanResources", "Human Resources"),
        ],
      },
    ],
  },
  {
    id: "message-to-management",
    title: "Message To Management",
    description:
      "Share ideas, roadblocks, and operational questions directly with leadership.",
    sections: [
      {
        id: "message-to-management-details",
        title: "Message Details",
        fields: [
          {
            name: "employeeName",
            label: "Employee Name",
            type: "text",
            placeholder: "Enter employee name",
            required: true,
          },
          {
            name: "department",
            label: "Department",
            type: "select",
            placeholder: "Select department",
            options: departmentOptions,
            required: true,
          },
          {
            name: "subject",
            label: "Subject",
            type: "text",
            placeholder: "What is this message about?",
            required: true,
          },
          {
            name: "message",
            label: "Message",
            type: "textarea",
            placeholder: "Enter your message",
            rows: 5,
            required: true,
          },
        ],
      },
      buildEmployeeSignOffSection("message-to-management-sign-off"),
    ],
  },
];
