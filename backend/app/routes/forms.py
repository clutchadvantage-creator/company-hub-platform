import json
from copy import deepcopy
from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException, Query

from app.admin_utils import log_audit_event, require_admin_name
from app.config import FORM_SUBMISSIONS_DATA_PATH

router = APIRouter(prefix="/api/forms", tags=["Forms"])

DATA_PATH = FORM_SUBMISSIONS_DATA_PATH
ALLOWED_STATUSES = ["New", "In Review", "Completed", "Rejected"]
DEFAULT_FORM_CATEGORY = "General"
FORM_TYPE_CATEGORIES = {
    "Time Off Request": "Human Resources",
    "Maintenance Request": "Maintenance",
    "Safety Concern / Near Miss": "Safety",
    "Incident Report": "Safety",
    "Employee Injury Report": "Safety",
    "Incident Investigation": "Safety",
    "Message To Management": "Management",
    "Job Opening Application": "Human Resources",
}
KEYWORD_CATEGORY_RULES = [
    ("safety", "Safety"),
    ("injury", "Safety"),
    ("incident", "Safety"),
    ("maintenance", "Maintenance"),
    ("time off", "Human Resources"),
    ("human resources", "Human Resources"),
    ("hr", "Human Resources"),
    ("quality", "Quality"),
    ("production", "Production"),
    ("engineering", "Engineering"),
    ("management", "Management"),
]
PREVIEW_PRIORITY_KEYWORDS = [
    "message",
    "description",
    "details",
    "reason",
    "subject",
    "concern",
    "narrative",
    "statement",
    "location",
    "problem",
]
PREVIEW_EXCLUDED_FIELDS = {"formType", "employeeName", "department"}


def is_binary_data_value(value) -> bool:
    return isinstance(value, str) and value.startswith("data:image/")


def read_submissions():
    if not DATA_PATH.exists():
        return []

    with open(DATA_PATH, "r", encoding="utf-8") as file:
        return json.load(file)


def write_submissions(data):
    with open(DATA_PATH, "w", encoding="utf-8") as file:
        json.dump(data, file, indent=2)


def get_next_submission_id(submissions):
    return max((submission.get("id", 0) for submission in submissions), default=0) + 1


def get_submission_or_404(submissions, submission_id):
    for submission in submissions:
        if submission.get("id") == submission_id:
            return submission

    raise HTTPException(status_code=404, detail="Submission not found")


def get_submission_employee_name(payload: dict) -> str:
    direct_name_keys = [
        "employeeName",
        "employeePrintedName",
        "printedName",
        "name",
    ]

    for key in direct_name_keys:
        value = str(payload.get(key, "")).strip()

        if value:
            return value

    name_parts = [
        str(payload.get("firstName", "")).strip(),
        str(payload.get("middleInitial", "")).strip(),
        str(payload.get("lastName", "")).strip(),
    ]
    combined_name = " ".join(part for part in name_parts if part)

    if combined_name:
        return combined_name

    alternate_name_parts = [
        str(payload.get("employeeFirstName", "")).strip(),
        str(payload.get("employeeMiddleInitial", "")).strip(),
        str(payload.get("employeeLastName", "")).strip(),
    ]
    alternate_combined_name = " ".join(
        part for part in alternate_name_parts if part
    )

    return alternate_combined_name


def get_submission_department(payload: dict) -> str:
    department_keys = [
        "department",
        "departmentWorkingFor",
        "departmentRegularlyWorked",
    ]

    for key in department_keys:
        value = str(payload.get(key, "")).strip()

        if value:
            return value

    return ""


def infer_form_category(form_type: str, payload: dict) -> str:
    normalized_form_type = str(form_type or "").strip()

    if normalized_form_type in FORM_TYPE_CATEGORIES:
        return FORM_TYPE_CATEGORIES[normalized_form_type]

    searchable_values = " ".join(
        flatten_search_values(
            {
                "formType": normalized_form_type,
                "employeeName": get_submission_employee_name(payload),
                "department": get_submission_department(payload),
                "payload": payload,
            }
        )
    ).lower()

    for keyword, category in KEYWORD_CATEGORY_RULES:
        if keyword in searchable_values:
            return category

    return DEFAULT_FORM_CATEGORY


def normalize_submission_payload(form_type: str, payload):
    if isinstance(payload, dict):
        normalized_payload = deepcopy(payload)
    else:
        normalized_payload = {"value": payload}

    normalized_payload["formType"] = form_type
    return normalized_payload


def normalize_status(status_value) -> str:
    candidate_status = str(status_value or "").strip()

    if candidate_status in ALLOWED_STATUSES:
        return candidate_status

    return "New"


def normalize_boolean(value) -> bool:
    if isinstance(value, bool):
        return value

    return str(value or "").strip().lower() in {"true", "1", "yes", "y"}


def extract_preview_candidates(value, parent_key: str = "") -> list[tuple[int, str]]:
    if isinstance(value, dict):
        preview_candidates = []

        for key, nested_value in value.items():
            if key in PREVIEW_EXCLUDED_FIELDS:
                continue

            preview_candidates.extend(extract_preview_candidates(nested_value, key))

        return preview_candidates

    if isinstance(value, list):
        preview_candidates = []

        for nested_value in value:
            preview_candidates.extend(extract_preview_candidates(nested_value, parent_key))

        return preview_candidates

    if value is None:
        return []

    preview_text = str(value).strip()

    if not preview_text or is_binary_data_value(preview_text):
        return []

    normalized_parent_key = parent_key.lower()
    priority = 1

    if any(keyword in normalized_parent_key for keyword in PREVIEW_PRIORITY_KEYWORDS):
        priority = 0

    return [(priority, preview_text.replace("\n", " "))]


def build_submission_preview(payload: dict) -> str:
    preview_candidates = extract_preview_candidates(payload)

    if not preview_candidates:
        return ""

    preview_candidates.sort(key=lambda item: (item[0], len(item[1])))
    preview_text = preview_candidates[0][1]

    if len(preview_text) > 160:
        return f"{preview_text[:157].rstrip()}..."

    return preview_text


def normalize_submission_record(submission: dict) -> dict:
    normalized_submission = dict(submission)
    form_type = str(
        normalized_submission.get("formType")
        or normalized_submission.get("data", {}).get("formType")
        or "General Form"
    ).strip()
    normalized_data = normalize_submission_payload(
        form_type,
        normalized_submission.get("data", {}),
    )
    employee_name = (
        str(normalized_submission.get("employeeName", "")).strip()
        or get_submission_employee_name(normalized_data)
    )
    department = (
        str(normalized_submission.get("department", "")).strip()
        or get_submission_department(normalized_data)
    )

    normalized_submission.update(
        {
            "formType": form_type,
            "category": normalized_submission.get("category")
            or infer_form_category(form_type, normalized_data),
            "status": normalize_status(normalized_submission.get("status")),
            "acknowledged": normalize_boolean(
                normalized_submission.get("acknowledged", False)
            ),
            "acknowledgedAt": str(
                normalized_submission.get("acknowledgedAt", "")
            ).strip(),
            "acknowledgedBy": str(
                normalized_submission.get("acknowledgedBy", "")
            ).strip(),
            "employeeName": employee_name,
            "department": department,
            "submittedAt": str(normalized_submission.get("submittedAt", "")).strip(),
            "updatedAt": str(
                normalized_submission.get("updatedAt")
                or normalized_submission.get("submittedAt")
                or ""
            ).strip(),
            "updatedBy": str(normalized_submission.get("updatedBy", "")).strip(),
            "completedAt": str(
                normalized_submission.get("completedAt")
                or (
                    normalized_submission.get("updatedAt", "")
                    if normalize_status(normalized_submission.get("status")) == "Completed"
                    else ""
                )
            ).strip(),
            "completedBy": str(
                normalized_submission.get("completedBy")
                or (
                    normalized_submission.get("updatedBy", "")
                    if normalize_status(normalized_submission.get("status")) == "Completed"
                    else ""
                )
            ).strip(),
            "createdBy": str(
                normalized_submission.get("createdBy") or employee_name or "Employee"
            ).strip(),
            "previewText": build_submission_preview(normalized_data),
            "data": normalized_data,
        }
    )

    return normalized_submission


def load_normalized_submissions():
    return [normalize_submission_record(submission) for submission in read_submissions()]


def build_submission_record(
    *,
    submission_id: int,
    form_type: str,
    payload_data,
    status: str = "New",
    existing_submission: dict | None = None,
    updated_by: str = "",
    acknowledged: bool | None = None,
) -> dict:
    now = datetime.now().isoformat(timespec="seconds")
    normalized_form_type = str(form_type or "").strip() or "General Form"
    normalized_data = normalize_submission_payload(normalized_form_type, payload_data)
    normalized_status = normalize_status(status)
    employee_name = get_submission_employee_name(normalized_data)
    department = get_submission_department(normalized_data)

    submission_record = dict(existing_submission or {})
    existing_acknowledged = normalize_boolean(submission_record.get("acknowledged", False))
    final_acknowledged = existing_acknowledged

    if acknowledged is not None:
        final_acknowledged = normalize_boolean(acknowledged)

    if normalized_status != "New":
        final_acknowledged = True

    acknowledged_at = str(submission_record.get("acknowledgedAt", "")).strip()
    acknowledged_by = str(submission_record.get("acknowledgedBy", "")).strip()

    if final_acknowledged and not existing_acknowledged:
        acknowledged_at = now
        acknowledged_by = updated_by or acknowledged_by

    if not final_acknowledged:
        acknowledged_at = ""
        acknowledged_by = ""

    existing_completed_by = str(submission_record.get("completedBy", "")).strip()
    existing_completed_at = str(submission_record.get("completedAt", "")).strip()
    final_completed_by = existing_completed_by
    final_completed_at = existing_completed_at

    if normalized_status == "Completed":
        if submission_record.get("status") != "Completed":
            final_completed_at = now
            final_completed_by = updated_by or existing_completed_by
        else:
            final_completed_at = existing_completed_at or now
            final_completed_by = existing_completed_by or updated_by
    else:
        final_completed_at = ""
        final_completed_by = ""

    submission_record.update(
        {
            "id": submission_id,
            "submittedAt": submission_record.get("submittedAt") or now,
            "updatedAt": now,
            "status": normalized_status,
            "acknowledged": final_acknowledged,
            "acknowledgedAt": acknowledged_at,
            "acknowledgedBy": acknowledged_by,
            "completedAt": final_completed_at,
            "completedBy": final_completed_by,
            "formType": normalized_form_type,
            "category": infer_form_category(normalized_form_type, normalized_data),
            "employeeName": employee_name,
            "department": department,
            "previewText": build_submission_preview(normalized_data),
            "data": normalized_data,
        }
    )

    if not submission_record.get("createdBy"):
        submission_record["createdBy"] = employee_name or "Employee"

    if updated_by:
        submission_record["updatedBy"] = updated_by

    return submission_record


def flatten_search_values(value):
    if isinstance(value, dict):
        flattened_values = []

        for nested_key, nested_value in value.items():
            flattened_values.append(str(nested_key))
            flattened_values.extend(flatten_search_values(nested_value))

        return flattened_values

    if isinstance(value, list):
        flattened_values = []

        for nested_value in value:
            flattened_values.extend(flatten_search_values(nested_value))

        return flattened_values

    if isinstance(value, bool):
        return ["yes" if value else "no"]

    if value is None:
        return []

    string_value = str(value).strip()

    if not string_value or is_binary_data_value(string_value):
        return []

    return [string_value]


def build_submission_search_text(submission: dict) -> str:
    searchable_parts = [
        str(submission.get("id", "")),
        submission.get("formType", ""),
        submission.get("category", ""),
        submission.get("employeeName", ""),
        submission.get("department", ""),
        submission.get("status", ""),
        "acknowledged" if submission.get("acknowledged") else "not acknowledged",
        submission.get("submittedAt", ""),
        submission.get("updatedAt", ""),
        submission.get("updatedBy", ""),
        submission.get("completedAt", ""),
        submission.get("completedBy", ""),
        submission.get("previewText", ""),
    ]
    searchable_parts.extend(flatten_search_values(submission.get("data", {})))

    return " ".join(part for part in searchable_parts if part).lower()


def matches_search_query(submission: dict, search_query: str) -> bool:
    query_terms = [term.lower() for term in str(search_query or "").split() if term]

    if not query_terms:
        return True

    searchable_text = build_submission_search_text(submission)
    return all(term in searchable_text for term in query_terms)


def parse_filter_date(value: str, label: str) -> date | None:
    normalized_value = str(value or "").strip()

    if not normalized_value:
        return None

    try:
        return date.fromisoformat(normalized_value)
    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=f"{label} must use YYYY-MM-DD format.",
        ) from error


def extract_submission_date(value) -> date | None:
    normalized_value = str(value or "").strip()

    if not normalized_value:
        return None

    try:
        return datetime.fromisoformat(normalized_value).date()
    except ValueError:
        try:
            return date.fromisoformat(normalized_value)
        except ValueError:
            return None


def matches_date_range(
    submission: dict,
    field_name: str,
    date_from: date | None,
    date_to: date | None,
) -> bool:
    if not date_from and not date_to:
        return True

    submission_date = extract_submission_date(submission.get(field_name, ""))

    if not submission_date:
        return False

    if date_from and submission_date < date_from:
        return False

    if date_to and submission_date > date_to:
        return False

    return True


def sort_submission_records(submissions: list[dict], sort_by: str, sort_direction: str):
    normalized_sort_by = str(sort_by or "submittedAt").strip()
    normalized_sort_direction = str(sort_direction or "desc").strip().lower()
    reverse_sort = normalized_sort_direction != "asc"

    def get_sort_value(submission: dict):
        value = submission.get(normalized_sort_by, "")

        if normalized_sort_by == "id":
            return int(submission.get("id", 0))

        return str(value or "").lower()

    return sorted(submissions, key=get_sort_value, reverse=reverse_sort)


def filter_submission_records(
    submissions: list[dict],
    *,
    search_query: str = "",
    status: str = "",
    category: str = "",
    form_type: str = "",
    employee_name: str = "",
    department: str = "",
    submitted_from: str = "",
    submitted_to: str = "",
    updated_from: str = "",
    updated_to: str = "",
) -> list[dict]:
    submitted_from_date = parse_filter_date(submitted_from, "Submitted from")
    submitted_to_date = parse_filter_date(submitted_to, "Submitted to")
    updated_from_date = parse_filter_date(updated_from, "Updated from")
    updated_to_date = parse_filter_date(updated_to, "Updated to")

    normalized_status = str(status or "").strip().lower()
    normalized_category = str(category or "").strip().lower()
    normalized_form_type = str(form_type or "").strip().lower()
    normalized_employee_name = str(employee_name or "").strip().lower()
    normalized_department = str(department or "").strip().lower()

    filtered_submissions = []

    for submission in submissions:
        if normalized_status and submission.get("status", "").lower() != normalized_status:
            continue

        if normalized_category and submission.get("category", "").lower() != normalized_category:
            continue

        if normalized_form_type and submission.get("formType", "").lower() != normalized_form_type:
            continue

        if normalized_employee_name and normalized_employee_name not in submission.get(
            "employeeName", ""
        ).lower():
            continue

        if normalized_department and normalized_department not in submission.get(
            "department", ""
        ).lower():
            continue

        if not matches_search_query(submission, search_query):
            continue

        if not matches_date_range(
            submission,
            "submittedAt",
            submitted_from_date,
            submitted_to_date,
        ):
            continue

        if not matches_date_range(
            submission,
            "updatedAt",
            updated_from_date,
            updated_to_date,
        ):
            continue

        filtered_submissions.append(submission)

    return filtered_submissions


def build_filter_options(submissions: list[dict]) -> dict:
    return {
        "statuses": ALLOWED_STATUSES,
        "categories": sorted(
            {
                submission.get("category", DEFAULT_FORM_CATEGORY)
                for submission in submissions
                if submission.get("category")
            }
        ),
        "formTypes": sorted(
            {submission.get("formType", "") for submission in submissions if submission.get("formType")}
        ),
        "departments": sorted(
            {
                submission.get("department", "")
                for submission in submissions
                if submission.get("department")
            }
        ),
    }


def build_change_summary(previous_submission: dict, updated_submission: dict) -> str:
    change_notes = []

    if previous_submission.get("formType") != updated_submission.get("formType"):
        change_notes.append(
            f"Form type: {previous_submission.get('formType', 'Unknown')} -> {updated_submission.get('formType', 'Unknown')}"
        )

    if previous_submission.get("status") != updated_submission.get("status"):
        change_notes.append(
            f"Status: {previous_submission.get('status', 'Unknown')} -> {updated_submission.get('status', 'Unknown')}"
        )

    if previous_submission.get("acknowledged") != updated_submission.get("acknowledged"):
        change_notes.append(
            "Acknowledgement state was updated."
        )

    if previous_submission.get("completedBy") != updated_submission.get("completedBy"):
        change_notes.append("Completion ownership was updated.")

    if previous_submission.get("category") != updated_submission.get("category"):
        change_notes.append(
            f"Category: {previous_submission.get('category', DEFAULT_FORM_CATEGORY)} -> {updated_submission.get('category', DEFAULT_FORM_CATEGORY)}"
        )

    if previous_submission.get("employeeName") != updated_submission.get("employeeName"):
        change_notes.append("Employee details were updated.")

    if previous_submission.get("department") != updated_submission.get("department"):
        change_notes.append("Department details were updated.")

    if previous_submission.get("data") != updated_submission.get("data"):
        change_notes.append("Submitted field values were edited and re-saved.")

    return "; ".join(change_notes) or "Submission record was reviewed and saved again."


@router.get("/submissions/impact-summary")
def get_submission_impact_summary():
    submissions = load_normalized_submissions()
    admin_reviews_pending = sum(
        1
        for submission in submissions
        if submission.get("status") in {"New", "In Review"}
    )

    return {
        "formsSubmitted": len(submissions),
        "paperFormsAvoided": len(submissions),
        "estimatedSheetsSaved": len(submissions) * 2,
        "requestsSentDigitally": len(submissions),
        "adminReviewsPending": admin_reviews_pending,
    }


@router.get("/submissions")
def get_submissions(
    search: str = Query(default=""),
    status: str = Query(default=""),
    category: str = Query(default=""),
    form_type: str = Query(default="", alias="formType"),
    employee_name: str = Query(default="", alias="employeeName"),
    department: str = Query(default=""),
    submitted_from: str = Query(default="", alias="submittedFrom"),
    submitted_to: str = Query(default="", alias="submittedTo"),
    updated_from: str = Query(default="", alias="updatedFrom"),
    updated_to: str = Query(default="", alias="updatedTo"),
    sort_by: str = Query(default="submittedAt", alias="sortBy"),
    sort_direction: str = Query(default="desc", alias="sortDirection"),
    _: str = Depends(require_admin_name),
):
    submissions = load_normalized_submissions()
    filtered_submissions = filter_submission_records(
        submissions,
        search_query=search,
        status=status,
        category=category,
        form_type=form_type,
        employee_name=employee_name,
        department=department,
        submitted_from=submitted_from,
        submitted_to=submitted_to,
        updated_from=updated_from,
        updated_to=updated_to,
    )
    sorted_submissions = sort_submission_records(
        filtered_submissions,
        sort_by,
        sort_direction,
    )

    return {
        "items": sorted_submissions,
        "totalCount": len(sorted_submissions),
        "totalSavedCount": len(submissions),
        "filters": build_filter_options(submissions),
    }


@router.get("/submissions/{submission_id}")
def get_submission(
    submission_id: int,
    _: str = Depends(require_admin_name),
):
    submissions = load_normalized_submissions()
    return get_submission_or_404(submissions, submission_id)


@router.put("/submissions/{submission_id}/status")
def update_submission_status(
    submission_id: int,
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    new_status = str(payload.get("status", "")).strip()

    if new_status not in ALLOWED_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status. Allowed statuses: {', '.join(ALLOWED_STATUSES)}",
        )

    submissions = read_submissions()
    submission = get_submission_or_404(submissions, submission_id)
    normalized_existing_submission = normalize_submission_record(submission)
    updated_submission = build_submission_record(
        submission_id=submission_id,
        form_type=normalized_existing_submission.get("formType", "General Form"),
        payload_data=normalized_existing_submission.get("data", {}),
        status=new_status,
        existing_submission=normalized_existing_submission,
        updated_by=admin_name,
    )

    submission_index = submissions.index(submission)
    submissions[submission_index] = updated_submission
    write_submissions(submissions)

    log_audit_event(
        actor_name=admin_name,
        action=(
            f"{updated_submission.get('formType', 'Request')} #{submission_id} moved to {new_status}"
        ),
        category="Requests",
        details=f"Previous status: {normalized_existing_submission.get('status', 'New')}",
    )

    return {
        "message": "Request status updated successfully",
        "submission": updated_submission,
    }


@router.put("/submissions/{submission_id}/acknowledge")
def acknowledge_submission(
    submission_id: int,
    admin_name: str = Depends(require_admin_name),
):
    submissions = read_submissions()
    submission = get_submission_or_404(submissions, submission_id)
    normalized_existing_submission = normalize_submission_record(submission)

    if normalized_existing_submission.get("acknowledged"):
        return {
            "message": "Request is already acknowledged.",
            "submission": normalized_existing_submission,
        }

    acknowledged_submission = build_submission_record(
        submission_id=submission_id,
        form_type=normalized_existing_submission.get("formType", "General Form"),
        payload_data=normalized_existing_submission.get("data", {}),
        status=normalized_existing_submission.get("status", "New"),
        existing_submission=normalized_existing_submission,
        updated_by=admin_name,
        acknowledged=True,
    )

    submission_index = submissions.index(submission)
    submissions[submission_index] = acknowledged_submission
    write_submissions(submissions)

    log_audit_event(
        actor_name=admin_name,
        action=(
            f"{acknowledged_submission.get('formType', 'Request')} #{submission_id} acknowledged"
        ),
        category="Requests",
        details="The request was acknowledged without changing its workflow status.",
    )

    return {
        "message": "Request acknowledged successfully",
        "submission": acknowledged_submission,
    }


@router.put("/submissions/{submission_id}")
def update_submission(
    submission_id: int,
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    submissions = read_submissions()
    submission = get_submission_or_404(submissions, submission_id)
    normalized_existing_submission = normalize_submission_record(submission)

    updated_form_type = str(
        payload.get("formType", normalized_existing_submission.get("formType", "General Form"))
    ).strip() or normalized_existing_submission.get("formType", "General Form")
    updated_status = str(
        payload.get("status", normalized_existing_submission.get("status", "New"))
    ).strip() or normalized_existing_submission.get("status", "New")

    if updated_status not in ALLOWED_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status. Allowed statuses: {', '.join(ALLOWED_STATUSES)}",
        )

    updated_data = payload.get("data", normalized_existing_submission.get("data", {}))

    if not isinstance(updated_data, dict):
        raise HTTPException(
            status_code=400,
            detail="Submission data must be a JSON object.",
        )

    updated_submission = build_submission_record(
        submission_id=submission_id,
        form_type=updated_form_type,
        payload_data=updated_data,
        status=updated_status,
        existing_submission=normalized_existing_submission,
        updated_by=admin_name,
        acknowledged=payload.get(
            "acknowledged",
            normalized_existing_submission.get("acknowledged", False),
        ),
    )

    submission_index = submissions.index(submission)
    submissions[submission_index] = updated_submission
    write_submissions(submissions)

    log_audit_event(
        actor_name=admin_name,
        action=(
            f"{updated_submission.get('formType', 'Request')} #{submission_id} edited and re-saved"
        ),
        category="Requests",
        details=build_change_summary(
            normalized_existing_submission,
            updated_submission,
        ),
    )

    return {
        "message": "Submission updated successfully",
        "submission": updated_submission,
    }


@router.post("/submit")
def submit_form(payload: dict):
    submissions = read_submissions()
    form_type = str(payload.get("formType", "General Form")).strip() or "General Form"
    new_submission = build_submission_record(
        submission_id=get_next_submission_id(submissions),
        form_type=form_type,
        payload_data=payload,
        status="New",
        updated_by="System",
        acknowledged=False,
    )
    new_submission["createdBy"] = new_submission.get("employeeName") or "Employee"

    submissions.append(new_submission)
    write_submissions(submissions)

    log_audit_event(
        actor_name=new_submission.get("employeeName") or "Employee",
        action=f"{new_submission['formType']} submitted",
        category="Forms",
        details=(
            f"Submission #{new_submission['id']} was created under "
            f"{new_submission['category']}."
        ),
    )

    return {
        "message": "Form submitted successfully",
        "submission": new_submission,
    }
