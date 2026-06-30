import json
import re
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request

from app.admin_utils import log_audit_event, require_admin_name
from app.config import (
    DEPARTMENT_DOCUMENTS_DATA_PATH,
    DEPARTMENT_DOCUMENT_UPLOADS_DIR,
    DOCUMENT_DEPARTMENTS_DATA_PATH,
)

router = APIRouter(prefix="/api/documents", tags=["Documents"])


def normalize_text(value) -> str:
    return " ".join(str(value or "").split()).strip()


def ensure_json_list_file(file_path: Path) -> None:
    if file_path.exists():
        return

    file_path.parent.mkdir(parents=True, exist_ok=True)

    with open(file_path, "w", encoding="utf-8") as file:
        json.dump([], file, indent=2)


def read_json_list_file(
    file_path: Path,
    *,
    read_error_detail: str,
    invalid_detail: str,
) -> list[dict]:
    ensure_json_list_file(file_path)

    try:
        with open(file_path, "r", encoding="utf-8") as file:
            data = json.load(file)
    except (OSError, json.JSONDecodeError) as error:
        raise HTTPException(
            status_code=500,
            detail=read_error_detail,
        ) from error

    if not isinstance(data, list):
        raise HTTPException(
            status_code=500,
            detail=invalid_detail,
        )

    return [item for item in data if isinstance(item, dict)]


def read_document_items() -> list[dict]:
    return read_json_list_file(
        DEPARTMENT_DOCUMENTS_DATA_PATH,
        read_error_detail="Unable to read department document records.",
        invalid_detail="Department document storage is not a valid list.",
    )


def read_department_items() -> list[dict]:
    return read_json_list_file(
        DOCUMENT_DEPARTMENTS_DATA_PATH,
        read_error_detail="Unable to read document department records.",
        invalid_detail="Document department storage is not a valid list.",
    )


def get_department_sort_order(item: dict, fallback: int = 0) -> int:
    try:
        return int(item.get("sortOrder", fallback))
    except (TypeError, ValueError):
        return fallback


def sort_document_items(items: list[dict]) -> list[dict]:
    return sorted(
        items,
        key=lambda item: (
            normalize_text(item.get("department", "")),
            normalize_text(item.get("title", "")),
            normalize_text(item.get("originalFileName", "")),
        ),
    )


def sort_department_items(items: list[dict]) -> list[dict]:
    return sorted(
        items,
        key=lambda item: (
            get_department_sort_order(item),
            normalize_text(item.get("title", "")),
        ),
    )


def write_document_items(items: list[dict]) -> None:
    ensure_json_list_file(DEPARTMENT_DOCUMENTS_DATA_PATH)

    with open(DEPARTMENT_DOCUMENTS_DATA_PATH, "w", encoding="utf-8") as file:
        json.dump(sort_document_items(items), file, indent=2)


def write_department_items(items: list[dict]) -> None:
    ensure_json_list_file(DOCUMENT_DEPARTMENTS_DATA_PATH)

    with open(DOCUMENT_DEPARTMENTS_DATA_PATH, "w", encoding="utf-8") as file:
        json.dump(sort_department_items(items), file, indent=2)


def find_document_item(items: list[dict], item_id: str) -> tuple[int, dict]:
    for index, item in enumerate(items):
        if item.get("id") == item_id:
            return index, item

    raise HTTPException(status_code=404, detail="Department document not found.")


def find_department_item(items: list[dict], department_id: str) -> tuple[int, dict]:
    for index, item in enumerate(items):
        if item.get("id") == department_id:
            return index, item

    raise HTTPException(status_code=404, detail="Document department not found.")


def build_department_title_lookup(items: list[dict]) -> dict[str, str]:
    lookup: dict[str, str] = {}

    for item in items:
        title = normalize_text(item.get("title", ""))

        if title:
            lookup[title.lower()] = title

    return lookup


def list_department_titles(items: list[dict]) -> list[str]:
    return [
        normalize_text(item.get("title", ""))
        for item in sort_department_items(items)
        if normalize_text(item.get("title", ""))
    ]


def normalize_department(value, department_items: list[dict] | None = None) -> str:
    departments = department_items if department_items is not None else read_department_items()
    department_value = normalize_text(value)

    if not departments:
        raise HTTPException(
            status_code=400,
            detail="No document departments exist yet. Create a department first.",
        )

    normalized_department = build_department_title_lookup(departments).get(
        department_value.lower()
    )

    if not normalized_department:
        allowed_departments = ", ".join(list_department_titles(departments))
        raise HTTPException(
            status_code=400,
            detail=f"Department must be one of: {allowed_departments}.",
        )

    return normalized_department


def sanitize_uploaded_file_name(file_name: str) -> tuple[str, str]:
    original_path = Path(file_name)
    safe_stem = re.sub(r"[^A-Za-z0-9_-]+", "-", original_path.stem).strip("-")
    safe_suffix = re.sub(r"[^A-Za-z0-9.]+", "", original_path.suffix)

    if not safe_stem:
        safe_stem = "document"

    if not safe_suffix:
        safe_suffix = ".bin"

    return safe_stem, safe_suffix


def build_document_file_url(request: Request, stored_file_name: str) -> str:
    base_url = str(request.base_url).rstrip("/")
    return f"{base_url}/department-document-files/{stored_file_name}"


def build_document_response(item: dict, request: Request) -> dict:
    file_name = (
        normalize_text(item.get("originalFileName", ""))
        or normalize_text(item.get("storedFileName", ""))
    )
    file_extension = Path(file_name).suffix.replace(".", "").upper() or "FILE"

    return {
        **item,
        "fileUrl": build_document_file_url(
            request,
            item.get("storedFileName", ""),
        ),
        "fileExtension": file_extension,
    }


def build_document_item(
    *,
    payload: dict,
    stored_file_name: str,
    original_file_name: str,
) -> dict:
    department_items = read_department_items()
    title = normalize_text(payload.get("title", ""))
    description = normalize_text(payload.get("description", ""))

    if not title:
        raise HTTPException(status_code=400, detail="Document title is required.")

    now = datetime.now().isoformat(timespec="seconds")

    return {
        "id": f"department-document-{uuid4().hex[:12]}",
        "title": title,
        "department": normalize_department(
            payload.get("department", ""),
            department_items,
        ),
        "description": description,
        "filePath": f"uploads/department_documents/{stored_file_name}",
        "storedFileName": stored_file_name,
        "originalFileName": original_file_name,
        "createdAt": now,
        "updatedAt": now,
    }


def build_department_item(payload: dict, existing_items: list[dict]) -> dict:
    title = normalize_text(payload.get("title", ""))
    description = normalize_text(payload.get("description", ""))

    if not title:
        raise HTTPException(status_code=400, detail="Department name is required.")

    if title.lower() in build_department_title_lookup(existing_items):
        raise HTTPException(
            status_code=400,
            detail="A document department with that name already exists.",
        )

    next_sort_order = (
        max(
            (
                get_department_sort_order(item, index)
                for index, item in enumerate(existing_items)
            ),
            default=-1,
        )
        + 1
    )
    now = datetime.now().isoformat(timespec="seconds")

    return {
        "id": f"document-department-{uuid4().hex[:12]}",
        "title": title,
        "description": description,
        "sortOrder": next_sort_order,
        "createdAt": now,
        "updatedAt": now,
    }


def count_documents_for_department(document_items: list[dict], department_title: str) -> int:
    normalized_title = normalize_text(department_title).lower()

    return sum(
        1
        for item in document_items
        if normalize_text(item.get("department", "")).lower() == normalized_title
    )


def sync_documents_for_renamed_department(
    *,
    previous_title: str,
    next_title: str,
    updated_at: str,
) -> None:
    normalized_previous_title = normalize_text(previous_title).lower()

    if not normalized_previous_title or normalized_previous_title == next_title.lower():
        return

    document_items = read_document_items()
    did_update_documents = False

    for item in document_items:
        if normalize_text(item.get("department", "")).lower() != normalized_previous_title:
            continue

        item["department"] = next_title
        item["updatedAt"] = updated_at
        did_update_documents = True

    if did_update_documents:
        write_document_items(document_items)


def delete_stored_file(stored_file_name: str) -> None:
    normalized_file_name = normalize_text(stored_file_name)

    if not normalized_file_name:
        return

    stored_file_path = DEPARTMENT_DOCUMENT_UPLOADS_DIR / normalized_file_name

    if stored_file_path.exists():
        stored_file_path.unlink()


@router.get("/")
def get_department_documents(request: Request):
    items = read_document_items()
    departments = read_department_items()

    return {
        "items": [
            build_document_response(item, request)
            for item in sort_document_items(items)
        ],
        "departments": sort_department_items(departments),
    }


@router.get("/departments")
def get_document_departments():
    return {
        "items": sort_department_items(read_department_items()),
    }


@router.post("/departments")
def create_document_department(
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    existing_items = read_department_items()
    item = build_department_item(payload, existing_items)
    existing_items.append(item)
    write_department_items(existing_items)

    log_audit_event(
        actor_name=admin_name,
        action="Document departments updated",
        category="Documents",
        details=f"Created the {item.get('title') or 'new'} document department.",
    )

    return {
        "message": "Document department created successfully.",
        "item": item,
    }


@router.put("/departments/{department_id}")
def update_document_department(
    department_id: str,
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    items = read_department_items()
    item_index, existing_item = find_department_item(items, department_id)
    updated_title = normalize_text(payload.get("title", existing_item.get("title", "")))

    if not updated_title:
        raise HTTPException(status_code=400, detail="Department name is required.")

    sibling_items = [item for index, item in enumerate(items) if index != item_index]

    if updated_title.lower() in build_department_title_lookup(sibling_items):
        raise HTTPException(
            status_code=400,
            detail="A document department with that name already exists.",
        )

    updated_at = datetime.now().isoformat(timespec="seconds")
    updated_item = {
        **existing_item,
        "title": updated_title,
        "description": normalize_text(
            payload.get("description", existing_item.get("description", ""))
        ),
        "updatedAt": updated_at,
    }
    items[item_index] = updated_item
    write_department_items(items)
    sync_documents_for_renamed_department(
        previous_title=existing_item.get("title", ""),
        next_title=updated_title,
        updated_at=updated_at,
    )

    log_audit_event(
        actor_name=admin_name,
        action="Document departments updated",
        category="Documents",
        details=f"Updated the {updated_item.get('title') or department_id} department.",
    )

    return {
        "message": "Document department updated successfully.",
        "item": updated_item,
    }


@router.delete("/departments/{department_id}")
def delete_document_department(
    department_id: str,
    admin_name: str = Depends(require_admin_name),
):
    department_items = read_department_items()
    item_index, existing_item = find_department_item(department_items, department_id)
    document_items = read_document_items()
    document_count = count_documents_for_department(
        document_items,
        existing_item.get("title", ""),
    )

    if document_count:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Move or delete the {document_count} document"
                f"{'' if document_count == 1 else 's'} in "
                f"{existing_item.get('title') or 'this department'} before removing it."
            ),
        )

    del department_items[item_index]
    write_department_items(department_items)

    log_audit_event(
        actor_name=admin_name,
        action="Document departments updated",
        category="Documents",
        details=f"Deleted the {existing_item.get('title') or department_id} department.",
    )

    return {"message": "Document department deleted successfully."}


@router.post("/upload")
async def upload_department_document(
    request: Request,
    admin_name: str = Depends(require_admin_name),
):
    title = normalize_text(request.headers.get("x-document-title", ""))
    department = normalize_text(request.headers.get("x-document-department", ""))
    description = normalize_text(request.headers.get("x-document-description", ""))
    file_name = normalize_text(request.headers.get("x-file-name", ""))

    if not title:
        raise HTTPException(status_code=400, detail="Document title is required.")

    department_items = read_department_items()
    normalized_department = normalize_department(department, department_items)

    if not file_name:
        raise HTTPException(status_code=400, detail="Document file name is required.")

    file_bytes = await request.body()

    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded document is empty.")

    safe_stem, safe_suffix = sanitize_uploaded_file_name(file_name)
    stored_file_name = (
        f"{datetime.now().strftime('%Y%m%d%H%M%S')}-"
        f"{safe_stem}-{uuid4().hex[:8]}{safe_suffix}"
    )
    stored_file_path = DEPARTMENT_DOCUMENT_UPLOADS_DIR / stored_file_name

    with open(stored_file_path, "wb") as file:
        file.write(file_bytes)

    item = build_document_item(
        payload={
            "title": title,
            "department": normalized_department,
            "description": description,
        },
        stored_file_name=stored_file_name,
        original_file_name=file_name,
    )
    items = read_document_items()
    items.append(item)
    write_document_items(items)

    log_audit_event(
        actor_name=admin_name,
        action="Department document library updated",
        category="Documents",
        details=(
            f"Uploaded {item.get('title') or 'a document'} "
            f"to {item.get('department') or 'the library'}."
        ),
    )

    return {
        "message": "Department document uploaded successfully.",
        "item": build_document_response(item, request),
    }


@router.put("/{item_id}")
def update_department_document(
    item_id: str,
    payload: dict,
    request: Request,
    admin_name: str = Depends(require_admin_name),
):
    items = read_document_items()
    item_index, existing_item = find_document_item(items, item_id)
    title = normalize_text(payload.get("title", existing_item.get("title", "")))

    if not title:
        raise HTTPException(status_code=400, detail="Document title is required.")

    updated_item = {
        **existing_item,
        "title": title,
        "department": normalize_department(
            payload.get("department", existing_item.get("department", "")),
            read_department_items(),
        ),
        "description": normalize_text(
            payload.get("description", existing_item.get("description", ""))
        ),
        "updatedAt": datetime.now().isoformat(timespec="seconds"),
    }
    items[item_index] = updated_item
    write_document_items(items)

    log_audit_event(
        actor_name=admin_name,
        action="Department document library updated",
        category="Documents",
        details=(
            f"Updated metadata for {updated_item.get('title') or item_id} "
            f"in {updated_item.get('department') or 'the library'}."
        ),
    )

    return {
        "message": "Department document updated successfully.",
        "item": build_document_response(updated_item, request),
    }


@router.post("/{item_id}/replace-file")
async def replace_department_document_file(
    item_id: str,
    request: Request,
    admin_name: str = Depends(require_admin_name),
):
    file_name = normalize_text(request.headers.get("x-file-name", ""))

    if not file_name:
        raise HTTPException(status_code=400, detail="Document file name is required.")

    file_bytes = await request.body()

    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded document is empty.")

    items = read_document_items()
    item_index, existing_item = find_document_item(items, item_id)
    safe_stem, safe_suffix = sanitize_uploaded_file_name(file_name)
    stored_file_name = (
        f"{datetime.now().strftime('%Y%m%d%H%M%S')}-"
        f"{safe_stem}-{uuid4().hex[:8]}{safe_suffix}"
    )
    stored_file_path = DEPARTMENT_DOCUMENT_UPLOADS_DIR / stored_file_name

    with open(stored_file_path, "wb") as file:
        file.write(file_bytes)

    updated_item = {
        **existing_item,
        "filePath": f"uploads/department_documents/{stored_file_name}",
        "storedFileName": stored_file_name,
        "originalFileName": file_name,
        "updatedAt": datetime.now().isoformat(timespec="seconds"),
    }
    items[item_index] = updated_item
    write_document_items(items)
    delete_stored_file(existing_item.get("storedFileName", ""))

    log_audit_event(
        actor_name=admin_name,
        action="Department document library updated",
        category="Documents",
        details=f"Replaced the file for {updated_item.get('title') or item_id}.",
    )

    return {
        "message": "Department document file replaced successfully.",
        "item": build_document_response(updated_item, request),
    }


@router.delete("/{item_id}")
def delete_department_document(
    item_id: str,
    admin_name: str = Depends(require_admin_name),
):
    items = read_document_items()
    item_index, existing_item = find_document_item(items, item_id)
    del items[item_index]
    write_document_items(items)
    delete_stored_file(existing_item.get("storedFileName", ""))

    log_audit_event(
        actor_name=admin_name,
        action="Department document library updated",
        category="Documents",
        details=(
            f"Deleted {existing_item.get('title') or item_id} "
            f"from {existing_item.get('department') or 'the library'}."
        ),
    )

    return {"message": "Department document deleted successfully."}
