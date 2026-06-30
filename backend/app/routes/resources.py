import json
import re
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request

from app.admin_utils import log_audit_event, require_admin_name
from app.config import (
    COMPANY_DIRECTORY_DATA_PATH,
    HOLIDAY_CALENDAR_DATA_PATH,
    MATERIAL_REFERENCE_GUIDE_DATA_PATH,
    PPE_MATRIX_DATA_PATH,
    SDS_LIBRARY_DATA_PATH,
    SDS_UPLOADS_DIR,
    TOOLS_EMERGENCY_CONTACTS_DATA_PATH,
)

router = APIRouter(prefix="/api/resources", tags=["Resources"])

RESOURCE_DEFINITIONS = {
    "directory": {
        "path": COMPANY_DIRECTORY_DATA_PATH,
        "label": "company directory entry",
        "list_label": "Company Directory",
        "category": "Tools",
        "sort_key": lambda item: (
            normalize_text(item.get("department", "")),
            normalize_text(item.get("name", "")),
        ),
        "fields": (
            "name",
            "department",
            "position",
            "extension",
            "email",
            "supervisor",
        ),
    },
    "holidays": {
        "path": HOLIDAY_CALENDAR_DATA_PATH,
        "label": "holiday entry",
        "list_label": "Holiday Calendar",
        "category": "Tools",
        "sort_key": lambda item: (
            normalize_text(item.get("date", "")),
            normalize_text(item.get("holidayName", "")),
        ),
        "fields": (
            "holidayName",
            "date",
            "notes",
        ),
    },
    "emergency-contacts": {
        "path": TOOLS_EMERGENCY_CONTACTS_DATA_PATH,
        "label": "emergency contact",
        "list_label": "Emergency Contacts",
        "category": "Tools",
        "sort_key": lambda item: (
            normalize_priority_value(item.get("priorityLevel", "")),
            normalize_text(item.get("contactName", "")),
        ),
        "fields": (
            "contactName",
            "role",
            "phone",
            "extension",
            "email",
            "priorityLevel",
        ),
    },
    "ppe-matrix": {
        "path": PPE_MATRIX_DATA_PATH,
        "label": "PPE matrix entry",
        "list_label": "PPE Matrix",
        "category": "Tools",
        "sort_key": lambda item: normalize_text(item.get("task", "")),
        "fields": (
            "task",
            "requiredPPE",
            "notes",
        ),
    },
    "materials": {
        "path": MATERIAL_REFERENCE_GUIDE_DATA_PATH,
        "label": "material reference",
        "list_label": "Material Reference Guide",
        "category": "Tools",
        "sort_key": lambda item: (
            normalize_text(item.get("category", "")),
            normalize_text(item.get("materialName", "")),
        ),
        "fields": (
            "materialName",
            "category",
            "description",
            "notes",
        ),
    },
}


def normalize_text(value) -> str:
    return " ".join(str(value or "").split()).strip()


def normalize_priority_value(value) -> str:
    priority_value = normalize_text(value).lower()
    order = {
        "critical": "1",
        "high": "2",
        "medium": "3",
        "low": "4",
    }
    return f"{order.get(priority_value, '9')}-{priority_value}"


def ensure_json_list_file(file_path: Path) -> None:
    if file_path.exists():
        return

    file_path.parent.mkdir(parents=True, exist_ok=True)

    with open(file_path, "w", encoding="utf-8") as file:
        json.dump([], file, indent=2)


def read_json_list(file_path: Path) -> list[dict]:
    ensure_json_list_file(file_path)

    try:
        with open(file_path, "r", encoding="utf-8") as file:
            data = json.load(file)
    except (OSError, json.JSONDecodeError) as error:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to read resource data from {file_path.name}.",
        ) from error

    if not isinstance(data, list):
        raise HTTPException(
            status_code=500,
            detail=f"{file_path.name} is not storing a valid list of records.",
        )

    return [item for item in data if isinstance(item, dict)]


def write_json_list(file_path: Path, items: list[dict]) -> None:
    ensure_json_list_file(file_path)

    with open(file_path, "w", encoding="utf-8") as file:
        json.dump(items, file, indent=2)


def build_resource_id(prefix: str) -> str:
    return f"{prefix}-{uuid4().hex[:12]}"


def get_resource_definition(resource_type: str) -> dict:
    definition = RESOURCE_DEFINITIONS.get(resource_type)

    if not definition:
        raise HTTPException(status_code=404, detail="Resource type not found")

    return definition


def build_simple_resource_item(resource_type: str, payload: dict, existing_item: dict | None = None) -> dict:
    definition = get_resource_definition(resource_type)
    timestamp = datetime.now().isoformat(timespec="seconds")
    item_id = existing_item.get("id") if existing_item else build_resource_id(resource_type)

    item = {
        "id": item_id,
        "updatedAt": timestamp,
    }

    if existing_item and existing_item.get("createdAt"):
        item["createdAt"] = existing_item["createdAt"]
    else:
        item["createdAt"] = timestamp

    for field_name in definition["fields"]:
        item[field_name] = normalize_text(payload.get(field_name, ""))

    return item


def build_sds_file_url(request: Request, stored_name: str) -> str:
    return f"{str(request.base_url).rstrip('/')}/sds-files/{stored_name}"


def sanitize_uploaded_file_name(file_name: str) -> tuple[str, str]:
    original_path = Path(file_name)
    safe_stem = re.sub(r"[^A-Za-z0-9_-]+", "-", original_path.stem).strip("-")
    safe_suffix = re.sub(r"[^A-Za-z0-9.]+", "", original_path.suffix)

    if not safe_stem:
        safe_stem = "sds"

    if safe_suffix.lower() != ".pdf":
        safe_suffix = ".pdf"

    return safe_stem, safe_suffix


def build_sds_item_response(item: dict, request: Request) -> dict:
    response_item = {
        **item,
        "fileUrl": build_sds_file_url(request, item.get("storedFileName", "")),
    }
    return response_item


def read_simple_resource_items(resource_type: str) -> list[dict]:
    definition = get_resource_definition(resource_type)
    items = read_json_list(definition["path"])
    return sorted(items, key=definition["sort_key"])


def find_resource_item(items: list[dict], item_id: str) -> tuple[int, dict]:
    for index, item in enumerate(items):
        if item.get("id") == item_id:
            return index, item

    raise HTTPException(status_code=404, detail="Record not found")


@router.get("/directory")
def get_company_directory():
    return {"items": read_simple_resource_items("directory")}


@router.post("/directory")
def create_company_directory_entry(
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("directory")
    items = read_json_list(definition["path"])
    item = build_simple_resource_item("directory", payload)
    items.append(item)
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="Company directory updated",
        category=definition["category"],
        details=f"Added company directory entry for {item.get('name') or 'a new contact'}.",
    )

    return {"message": "Directory entry added successfully.", "item": item}


@router.put("/directory/{item_id}")
def update_company_directory_entry(
    item_id: str,
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("directory")
    items = read_json_list(definition["path"])
    item_index, existing_item = find_resource_item(items, item_id)
    updated_item = build_simple_resource_item("directory", payload, existing_item)
    items[item_index] = updated_item
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="Company directory updated",
        category=definition["category"],
        details=f"Updated company directory entry for {updated_item.get('name') or item_id}.",
    )

    return {"message": "Directory entry updated successfully.", "item": updated_item}


@router.delete("/directory/{item_id}")
def delete_company_directory_entry(
    item_id: str,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("directory")
    items = read_json_list(definition["path"])
    item_index, existing_item = find_resource_item(items, item_id)
    del items[item_index]
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="Company directory updated",
        category=definition["category"],
        details=f"Deleted company directory entry for {existing_item.get('name') or item_id}.",
    )

    return {"message": "Directory entry deleted successfully."}


@router.get("/holidays")
def get_holiday_calendar():
    return {"items": read_simple_resource_items("holidays")}


@router.post("/holidays")
def create_holiday_entry(
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("holidays")
    items = read_json_list(definition["path"])
    item = build_simple_resource_item("holidays", payload)
    items.append(item)
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="Holiday calendar updated",
        category=definition["category"],
        details=f"Added holiday entry for {item.get('holidayName') or item['id']}.",
    )

    return {"message": "Holiday entry added successfully.", "item": item}


@router.put("/holidays/{item_id}")
def update_holiday_entry(
    item_id: str,
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("holidays")
    items = read_json_list(definition["path"])
    item_index, existing_item = find_resource_item(items, item_id)
    updated_item = build_simple_resource_item("holidays", payload, existing_item)
    items[item_index] = updated_item
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="Holiday calendar updated",
        category=definition["category"],
        details=f"Updated holiday entry for {updated_item.get('holidayName') or item_id}.",
    )

    return {"message": "Holiday entry updated successfully.", "item": updated_item}


@router.delete("/holidays/{item_id}")
def delete_holiday_entry(
    item_id: str,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("holidays")
    items = read_json_list(definition["path"])
    item_index, existing_item = find_resource_item(items, item_id)
    del items[item_index]
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="Holiday calendar updated",
        category=definition["category"],
        details=f"Deleted holiday entry for {existing_item.get('holidayName') or item_id}.",
    )

    return {"message": "Holiday entry deleted successfully."}


@router.get("/emergency-contacts")
def get_emergency_contacts():
    return {"items": read_simple_resource_items("emergency-contacts")}


@router.post("/emergency-contacts")
def create_emergency_contact(
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("emergency-contacts")
    items = read_json_list(definition["path"])
    item = build_simple_resource_item("emergency-contacts", payload)
    items.append(item)
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="Emergency contacts updated",
        category=definition["category"],
        details=f"Added emergency contact for {item.get('contactName') or item['id']}.",
    )

    return {"message": "Emergency contact added successfully.", "item": item}


@router.put("/emergency-contacts/{item_id}")
def update_emergency_contact(
    item_id: str,
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("emergency-contacts")
    items = read_json_list(definition["path"])
    item_index, existing_item = find_resource_item(items, item_id)
    updated_item = build_simple_resource_item(
        "emergency-contacts",
        payload,
        existing_item,
    )
    items[item_index] = updated_item
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="Emergency contacts updated",
        category=definition["category"],
        details=f"Updated emergency contact for {updated_item.get('contactName') or item_id}.",
    )

    return {"message": "Emergency contact updated successfully.", "item": updated_item}


@router.delete("/emergency-contacts/{item_id}")
def delete_emergency_contact(
    item_id: str,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("emergency-contacts")
    items = read_json_list(definition["path"])
    item_index, existing_item = find_resource_item(items, item_id)
    del items[item_index]
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="Emergency contacts updated",
        category=definition["category"],
        details=f"Deleted emergency contact for {existing_item.get('contactName') or item_id}.",
    )

    return {"message": "Emergency contact deleted successfully."}


@router.get("/ppe-matrix")
def get_ppe_matrix():
    return {"items": read_simple_resource_items("ppe-matrix")}


@router.post("/ppe-matrix")
def create_ppe_matrix_entry(
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("ppe-matrix")
    items = read_json_list(definition["path"])
    item = build_simple_resource_item("ppe-matrix", payload)
    items.append(item)
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="PPE matrix updated",
        category=definition["category"],
        details=f"Added PPE requirement for {item.get('task') or item['id']}.",
    )

    return {"message": "PPE entry added successfully.", "item": item}


@router.put("/ppe-matrix/{item_id}")
def update_ppe_matrix_entry(
    item_id: str,
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("ppe-matrix")
    items = read_json_list(definition["path"])
    item_index, existing_item = find_resource_item(items, item_id)
    updated_item = build_simple_resource_item("ppe-matrix", payload, existing_item)
    items[item_index] = updated_item
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="PPE matrix updated",
        category=definition["category"],
        details=f"Updated PPE requirement for {updated_item.get('task') or item_id}.",
    )

    return {"message": "PPE entry updated successfully.", "item": updated_item}


@router.delete("/ppe-matrix/{item_id}")
def delete_ppe_matrix_entry(
    item_id: str,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("ppe-matrix")
    items = read_json_list(definition["path"])
    item_index, existing_item = find_resource_item(items, item_id)
    del items[item_index]
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="PPE matrix updated",
        category=definition["category"],
        details=f"Deleted PPE requirement for {existing_item.get('task') or item_id}.",
    )

    return {"message": "PPE entry deleted successfully."}


@router.get("/materials")
def get_material_reference_guide():
    return {"items": read_simple_resource_items("materials")}


@router.post("/materials")
def create_material_reference(
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("materials")
    items = read_json_list(definition["path"])
    item = build_simple_resource_item("materials", payload)
    items.append(item)
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="Material reference guide updated",
        category=definition["category"],
        details=f"Added material reference for {item.get('materialName') or item['id']}.",
    )

    return {"message": "Material reference added successfully.", "item": item}


@router.put("/materials/{item_id}")
def update_material_reference(
    item_id: str,
    payload: dict,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("materials")
    items = read_json_list(definition["path"])
    item_index, existing_item = find_resource_item(items, item_id)
    updated_item = build_simple_resource_item("materials", payload, existing_item)
    items[item_index] = updated_item
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="Material reference guide updated",
        category=definition["category"],
        details=f"Updated material reference for {updated_item.get('materialName') or item_id}.",
    )

    return {"message": "Material reference updated successfully.", "item": updated_item}


@router.delete("/materials/{item_id}")
def delete_material_reference(
    item_id: str,
    admin_name: str = Depends(require_admin_name),
):
    definition = get_resource_definition("materials")
    items = read_json_list(definition["path"])
    item_index, existing_item = find_resource_item(items, item_id)
    del items[item_index]
    write_json_list(definition["path"], sorted(items, key=definition["sort_key"]))

    log_audit_event(
        actor_name=admin_name,
        action="Material reference guide updated",
        category=definition["category"],
        details=f"Deleted material reference for {existing_item.get('materialName') or item_id}.",
    )

    return {"message": "Material reference deleted successfully."}


@router.get("/sds")
def get_sds_library(request: Request):
    items = read_json_list(SDS_LIBRARY_DATA_PATH)
    sorted_items = sorted(
        items,
        key=lambda item: (
            normalize_text(item.get("manufacturer", "")),
            normalize_text(item.get("productName", "")),
        ),
    )
    return {
        "items": [build_sds_item_response(item, request) for item in sorted_items],
    }


@router.post("/sds/upload")
async def upload_sds_pdf(
    request: Request,
    admin_name: str = Depends(require_admin_name),
):
    file_name = normalize_text(request.headers.get("x-file-name", ""))
    product_name = normalize_text(request.headers.get("x-product-name", ""))
    manufacturer = normalize_text(request.headers.get("x-manufacturer", ""))
    category = normalize_text(request.headers.get("x-category", ""))

    if not product_name:
        raise HTTPException(status_code=400, detail="Product name is required")

    if not file_name:
        raise HTTPException(status_code=400, detail="PDF file name is required")

    file_bytes = await request.body()

    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded PDF is empty")

    safe_stem, safe_suffix = sanitize_uploaded_file_name(file_name)
    stored_file_name = (
        f"{datetime.now().strftime('%Y%m%d%H%M%S')}-"
        f"{safe_stem}-{uuid4().hex[:8]}{safe_suffix}"
    )
    stored_file_path = SDS_UPLOADS_DIR / stored_file_name

    with open(stored_file_path, "wb") as file:
        file.write(file_bytes)

    items = read_json_list(SDS_LIBRARY_DATA_PATH)
    sds_item = {
        "id": build_resource_id("sds"),
        "productName": product_name,
        "manufacturer": manufacturer,
        "category": category,
        "uploadDate": datetime.now().date().isoformat(),
        "filePath": f"uploads/sds/{stored_file_name}",
        "storedFileName": stored_file_name,
        "originalFileName": file_name,
        "createdAt": datetime.now().isoformat(timespec="seconds"),
        "updatedAt": datetime.now().isoformat(timespec="seconds"),
    }
    items.append(sds_item)
    write_json_list(
        SDS_LIBRARY_DATA_PATH,
        sorted(
            items,
            key=lambda item: (
                normalize_text(item.get("manufacturer", "")),
                normalize_text(item.get("productName", "")),
            ),
        ),
    )

    log_audit_event(
        actor_name=admin_name,
        action="SDS library updated",
        category="Tools",
        details=f"Uploaded SDS for {product_name}.",
    )

    return {
        "message": "SDS uploaded successfully.",
        "item": build_sds_item_response(sds_item, request),
    }


@router.put("/sds/{item_id}")
def update_sds_entry(
    item_id: str,
    payload: dict,
    request: Request,
    admin_name: str = Depends(require_admin_name),
):
    items = read_json_list(SDS_LIBRARY_DATA_PATH)
    item_index, existing_item = find_resource_item(items, item_id)
    updated_item = {
        **existing_item,
        "productName": normalize_text(payload.get("productName", existing_item.get("productName", ""))),
        "manufacturer": normalize_text(payload.get("manufacturer", existing_item.get("manufacturer", ""))),
        "category": normalize_text(payload.get("category", existing_item.get("category", ""))),
        "updatedAt": datetime.now().isoformat(timespec="seconds"),
    }
    items[item_index] = updated_item
    write_json_list(
        SDS_LIBRARY_DATA_PATH,
        sorted(
            items,
            key=lambda item: (
                normalize_text(item.get("manufacturer", "")),
                normalize_text(item.get("productName", "")),
            ),
        ),
    )

    log_audit_event(
        actor_name=admin_name,
        action="SDS library updated",
        category="Tools",
        details=f"Updated SDS entry for {updated_item.get('productName') or item_id}.",
    )

    return {
        "message": "SDS entry updated successfully.",
        "item": build_sds_item_response(updated_item, request),
    }


@router.delete("/sds/{item_id}")
def delete_sds_entry(
    item_id: str,
    admin_name: str = Depends(require_admin_name),
):
    items = read_json_list(SDS_LIBRARY_DATA_PATH)
    item_index, existing_item = find_resource_item(items, item_id)
    del items[item_index]
    write_json_list(
        SDS_LIBRARY_DATA_PATH,
        sorted(
            items,
            key=lambda item: (
                normalize_text(item.get("manufacturer", "")),
                normalize_text(item.get("productName", "")),
            ),
        ),
    )

    stored_file_name = normalize_text(existing_item.get("storedFileName", ""))

    if stored_file_name:
        stored_file_path = SDS_UPLOADS_DIR / stored_file_name

        if stored_file_path.exists():
            stored_file_path.unlink()

    log_audit_event(
        actor_name=admin_name,
        action="SDS library updated",
        category="Tools",
        details=f"Deleted SDS entry for {existing_item.get('productName') or item_id}.",
    )

    return {"message": "SDS entry deleted successfully."}
