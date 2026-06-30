import json
import re
from datetime import date, datetime
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request

from app.admin_utils import log_audit_event, require_admin_name
from app.config import (
    DASHBOARD_DATA_PATH,
    FORM_SUBMISSIONS_DATA_PATH,
    RESOURCE_UPLOADS_DIR,
)

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


def read_dashboard_data():
    with open(DASHBOARD_DATA_PATH, "r", encoding="utf-8") as file:
        return json.load(file)


def write_dashboard_data(data):
    with open(DASHBOARD_DATA_PATH, "w", encoding="utf-8") as file:
        json.dump(data, file, indent=2)


def read_form_submissions():
    if not FORM_SUBMISSIONS_DATA_PATH.exists():
        return []

    with open(FORM_SUBMISSIONS_DATA_PATH, "r", encoding="utf-8") as file:
        return json.load(file)


def create_resource_id():
    return f"resource-{uuid4().hex[:12]}"


def create_job_opening_id():
    return f"opening-{uuid4().hex[:12]}"


def normalize_employee_resources(resource_items):
    normalized_resources = []

    for resource_item in resource_items:
        if isinstance(resource_item, str):
            resource_text = resource_item.strip()

            if resource_text:
                normalized_resources.append(
                    {
                        "id": create_resource_id(),
                        "type": "text",
                        "text": resource_text,
                        "url": "",
                        "fileName": "",
                    }
                )

            continue

        if not isinstance(resource_item, dict):
            continue

        resource_type = str(resource_item.get("type", "text")).strip().lower()

        if resource_type not in {"text", "link", "file"}:
            resource_type = "text"

        normalized_resources.append(
            {
                "id": resource_item.get("id") or create_resource_id(),
                "type": resource_type,
                "text": str(resource_item.get("text", "")).strip(),
                "url": str(resource_item.get("url", "")).strip(),
                "fileName": str(resource_item.get("fileName", "")).strip(),
            }
        )

    return normalized_resources


def normalize_job_openings(job_opening_items):
    normalized_job_openings = []

    for job_opening_item in job_opening_items:
        if not isinstance(job_opening_item, dict):
            continue

        normalized_job_openings.append(
            {
                "id": job_opening_item.get("id") or create_job_opening_id(),
                "title": str(job_opening_item.get("title", "")).strip(),
                "department": str(job_opening_item.get("department", "")).strip(),
                "location": str(job_opening_item.get("location", "")).strip(),
                "shift": str(job_opening_item.get("shift", "")).strip(),
                "summary": str(job_opening_item.get("summary", "")).strip(),
                "applyInstructions": str(
                    job_opening_item.get("applyInstructions", "")
                ).strip(),
            }
        )

    return normalized_job_openings


def normalize_dashboard_data(data):
    return {
        "daysWithoutIncident": str(data.get("daysWithoutIncident", "")),
        "lastSafetyMeeting": data.get("lastSafetyMeeting", ""),
        "nextSafetyMeeting": data.get("nextSafetyMeeting", ""),
        "currentSafetyAlert": data.get("currentSafetyAlert", ""),
        "announcements": [
            item for item in data.get("announcements", []) if isinstance(item, str)
        ],
        "currentJobOpenings": normalize_job_openings(
            data.get("currentJobOpenings", [])
        ),
        "employeeResources": normalize_employee_resources(
            data.get("employeeResources", [])
        ),
        "anniversaryEntries": [
            {
                "id": entry.get("id"),
                "name": entry.get("name", ""),
                "hireDate": entry.get("hireDate", ""),
                "department": entry.get("department", ""),
            }
            for entry in data.get("anniversaryEntries", [])
            if isinstance(entry, dict)
        ],
        "emergencyContacts": [
            {
                "label": entry.get("label", ""),
                "value": entry.get("value", ""),
            }
            for entry in data.get("emergencyContacts", [])
            if isinstance(entry, dict)
        ],
        "adminNotifications": data.get("adminNotifications", []),
        "employeeMessages": data.get("employeeMessages", []),
    }


def format_anniversary_years(year_count: int):
    if year_count == 1:
        return "1 Year"

    return f"{year_count} Years"


def build_todays_work_anniversaries(dashboard_data):
    today = date.today()
    anniversary_entries = dashboard_data.get("anniversaryEntries", [])
    todays_anniversaries = []

    for entry in anniversary_entries:
        hire_date_value = entry.get("hireDate", "")

        try:
            hire_date = date.fromisoformat(hire_date_value)
        except ValueError:
            continue

        if hire_date.month != today.month or hire_date.day != today.day:
            continue

        years = max(today.year - hire_date.year, 0)

        todays_anniversaries.append(
            {
                "name": entry.get("name", "Employee"),
                "years": format_anniversary_years(years),
                "department": entry.get("department", ""),
            }
        )

    if todays_anniversaries:
        return sorted(
            todays_anniversaries,
            key=lambda item: item.get("name", "").lower(),
        )

    return []


def build_request_overview(submissions):
    overview = {
        "new": 0,
        "inReview": 0,
        "completed": 0,
        "rejected": 0,
        "total": len(submissions),
    }

    for submission in submissions:
        status = submission.get("status", "New")

        if status == "New":
            overview["new"] += 1
        elif status == "In Review":
            overview["inReview"] += 1
        elif status == "Completed":
            overview["completed"] += 1
        elif status == "Rejected":
            overview["rejected"] += 1

    return overview


def has_value_changed(current_value, next_value):
    return json.dumps(current_value, sort_keys=True) != json.dumps(
        next_value, sort_keys=True
    )


def build_dashboard_change_log_entries(current_data, updated_data):
    change_entries = []

    safety_fields = (
        "daysWithoutIncident",
        "lastSafetyMeeting",
        "nextSafetyMeeting",
        "currentSafetyAlert",
    )

    if any(
        current_data.get(field_name, "") != updated_data.get(field_name, "")
        for field_name in safety_fields
    ):
        change_entries.append(
            (
                "Safety snapshot updated",
                "Dashboard safety metrics or meeting details were changed.",
            )
        )

    if has_value_changed(
        current_data.get("announcements", []),
        updated_data.get("announcements", []),
    ):
        announcement_count = len(updated_data.get("announcements", []))
        change_entries.append(
            (
                "Company announcements updated",
                f"{announcement_count} active announcement(s) saved to the dashboard.",
            )
        )

    if has_value_changed(
        current_data.get("currentJobOpenings", []),
        updated_data.get("currentJobOpenings", []),
    ):
        opening_count = len(updated_data.get("currentJobOpenings", []))
        change_entries.append(
            (
                "Current job openings updated",
                f"{opening_count} internal job opening(s) are now posted on the dashboard.",
            )
        )

    if has_value_changed(
        current_data.get("employeeResources", []),
        updated_data.get("employeeResources", []),
    ):
        resource_count = len(updated_data.get("employeeResources", []))
        change_entries.append(
            (
                "Employee resources updated",
                f"{resource_count} dashboard resource item(s) are now available.",
            )
        )

    if has_value_changed(
        current_data.get("anniversaryEntries", []),
        updated_data.get("anniversaryEntries", []),
    ):
        anniversary_count = len(updated_data.get("anniversaryEntries", []))
        change_entries.append(
            (
                "Work anniversary schedule updated",
                f"{anniversary_count} anniversary reminder(s) are currently scheduled.",
            )
        )

    if has_value_changed(
        current_data.get("emergencyContacts", []),
        updated_data.get("emergencyContacts", []),
    ):
        contact_count = len(updated_data.get("emergencyContacts", []))
        change_entries.append(
            (
                "Emergency contacts updated",
                f"{contact_count} emergency contact row(s) were saved.",
            )
        )

    return change_entries


def sanitize_uploaded_file_name(file_name: str):
    original_path = Path(file_name)
    safe_stem = re.sub(r"[^A-Za-z0-9_-]+", "-", original_path.stem).strip("-")
    safe_suffix = re.sub(r"[^A-Za-z0-9.]+", "", original_path.suffix)

    if not safe_stem:
        safe_stem = "resource"

    return safe_stem, safe_suffix


def build_uploaded_file_url(request: Request, stored_name: str):
    return f"{str(request.base_url).rstrip('/')}/resource-files/{stored_name}"


@router.get("")
def get_dashboard():
    dashboard_data = normalize_dashboard_data(read_dashboard_data())
    submissions = read_form_submissions()

    return {
        **dashboard_data,
        "workAnniversaries": build_todays_work_anniversaries(dashboard_data),
        "requestOverview": build_request_overview(submissions),
    }


@router.get("/admin-config")
def get_dashboard_admin_config(_: str = Depends(require_admin_name)):
    dashboard_data = normalize_dashboard_data(read_dashboard_data())

    return {
        **dashboard_data,
        "todaysWorkAnniversaries": build_todays_work_anniversaries(dashboard_data),
        "serverDate": datetime.now().date().isoformat(),
    }


@router.put("/admin-config")
def update_dashboard_admin_config(
    data: dict,
    admin_name: str = Depends(require_admin_name),
):
    current_data = normalize_dashboard_data(read_dashboard_data())
    normalized_data = normalize_dashboard_data({**current_data, **data})
    change_entries = build_dashboard_change_log_entries(current_data, normalized_data)

    write_dashboard_data(normalized_data)

    for action, details in change_entries:
        log_audit_event(
            actor_name=admin_name,
            action=action,
            category="Dashboard",
            details=details,
        )

    return {
        "message": "Dashboard content updated successfully",
        "data": {
            **normalized_data,
            "todaysWorkAnniversaries": build_todays_work_anniversaries(
                normalized_data
            ),
            "serverDate": datetime.now().date().isoformat(),
        },
    }


@router.post("/resources/upload")
async def upload_dashboard_resource(
    request: Request,
    admin_name: str = Depends(require_admin_name),
):
    file_name = str(request.headers.get("x-file-name", "")).strip()

    if not file_name:
        raise HTTPException(status_code=400, detail="File name is required")

    file_bytes = await request.body()

    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    safe_stem, safe_suffix = sanitize_uploaded_file_name(file_name)
    stored_name = (
        f"{datetime.now().strftime('%Y%m%d%H%M%S')}-"
        f"{safe_stem}-{uuid4().hex[:8]}{safe_suffix}"
    )
    file_path = RESOURCE_UPLOADS_DIR / stored_name

    with open(file_path, "wb") as output_file:
        output_file.write(file_bytes)

    log_audit_event(
        actor_name=admin_name,
        action="Dashboard resource file uploaded",
        category="Dashboard",
        details=f"{file_name} was uploaded for employee resources.",
    )

    return {
        "message": "Resource file uploaded successfully",
        "resource": {
            "fileName": file_name,
            "url": build_uploaded_file_url(request, stored_name),
        },
    }


@router.put("")
def update_dashboard(data: dict, _: str = Depends(require_admin_name)):
    normalized_data = normalize_dashboard_data(data)
    write_dashboard_data(normalized_data)
    return {"message": "Dashboard updated", "data": normalized_data}


@router.post("/message")
def submit_employee_message(message: dict):
    data = read_dashboard_data()

    new_message = {
        "from": message.get("from", "Anonymous"),
        "message": message.get("message", "")
    }

    data["employeeMessages"].append(new_message)
    data["adminNotifications"].append("New message submitted to admin / management")

    write_dashboard_data(data)

    return {"message": "Message submitted successfully"}


@router.post("/time-off-request")
def submit_time_off_request(request: dict):
    data = read_dashboard_data()

    data["adminNotifications"].append(
        f"Time off request submitted by {request.get('employeeName', 'Employee')}"
    )

    write_dashboard_data(data)

    return {"message": "Time off request submitted successfully"}
