import json
import os
import shutil
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent
BACKEND_DIR = APP_DIR.parent
PROJECT_ROOT = BACKEND_DIR.parent
ENV_FILE_PATH = BACKEND_DIR / ".env"
LEGACY_DATA_DIR = APP_DIR / "data"
DEFAULT_STORAGE_ROOT = BACKEND_DIR / "storage"
FRONTEND_DIST_DIR = PROJECT_ROOT / "dist"
FRONTEND_ASSETS_DIR = PROJECT_ROOT / "src" / "assets"


def load_env_file(file_path: Path) -> None:
    if not file_path.exists():
        return

    for raw_line in file_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()

        if not line or line.startswith("#") or "=" not in line:
            continue

        key, value = line.split("=", 1)
        normalized_key = key.strip()
        normalized_value = value.strip()

        if (
            len(normalized_value) >= 2
            and normalized_value[0] == normalized_value[-1]
            and normalized_value[0] in {'"', "'"}
        ):
            normalized_value = normalized_value[1:-1]

        os.environ.setdefault(normalized_key, normalized_value)


def resolve_config_path(env_key: str, default_relative_path: str) -> Path:
    configured_value = os.getenv(env_key, "").strip()
    configured_path = Path(configured_value) if configured_value else Path(default_relative_path)

    if not configured_path.is_absolute():
        configured_path = BACKEND_DIR / configured_path

    return configured_path.resolve()


def parse_origin_list(value: str) -> list[str]:
    return [item.strip() for item in str(value or "").split(",") if item.strip()]


def ensure_directory(path: Path) -> None:
    path.mkdir(parents=True, exist_ok=True)


def copy_file_if_missing(target_path: Path, source_path: Path) -> None:
    if target_path.exists() or not source_path.exists():
        return

    ensure_directory(target_path.parent)
    shutil.copy2(source_path, target_path)


def copy_directory_contents_if_missing(target_directory: Path, source_directory: Path) -> None:
    if not source_directory.exists():
        return

    ensure_directory(target_directory)

    for source_item in source_directory.iterdir():
        target_item = target_directory / source_item.name

        if target_item.exists():
            continue

        if source_item.is_dir():
            shutil.copytree(source_item, target_item)
        else:
            shutil.copy2(source_item, target_item)


def ensure_json_file(path: Path, default_content) -> None:
    if path.exists():
        return

    ensure_directory(path.parent)

    with open(path, "w", encoding="utf-8") as file:
        json.dump(default_content, file, indent=2)


load_env_file(ENV_FILE_PATH)

CORS_ALLOWED_ORIGINS = parse_origin_list(os.getenv("CORS_ALLOWED_ORIGINS", ""))
DATA_DIR = resolve_config_path("DATA_DIR", "storage/data")
UPLOAD_DIR = resolve_config_path("UPLOAD_DIR", "storage/uploads")
BACKUP_DIR = resolve_config_path("BACKUP_DIR", "storage/backups")
ADMIN_AUDIT_LOG_RETENTION_DAYS = int(
    os.getenv("ADMIN_AUDIT_LOG_RETENTION_DAYS", "60")
)
ADMIN_SESSION_MAX_AGE_SECONDS = int(
    os.getenv("ADMIN_SESSION_MAX_AGE_SECONDS", str(60 * 60 * 12))
)

ADMIN_AUDIT_LOG_PATH = DATA_DIR / "admin_audit_log.json"
ADMIN_AUDIT_ARCHIVE_DIR = DATA_DIR / "admin_audit_log_archive"
ADMIN_PASSWORD_DATA_PATH = DATA_DIR / "admin_password.json"
DASHBOARD_DATA_PATH = DATA_DIR / "dashboard.json"
FORM_SUBMISSIONS_DATA_PATH = DATA_DIR / "form_submissions.json"
DEPARTMENT_DOCUMENTS_DATA_PATH = DATA_DIR / "department_documents.json"
DOCUMENT_DEPARTMENTS_DATA_PATH = DATA_DIR / "document_departments.json"
SDS_LIBRARY_DATA_PATH = DATA_DIR / "sds_library.json"
COMPANY_DIRECTORY_DATA_PATH = DATA_DIR / "company_directory.json"
HOLIDAY_CALENDAR_DATA_PATH = DATA_DIR / "holiday_calendar.json"
TOOLS_EMERGENCY_CONTACTS_DATA_PATH = DATA_DIR / "tools_emergency_contacts.json"
PPE_MATRIX_DATA_PATH = DATA_DIR / "ppe_matrix.json"
MATERIAL_REFERENCE_GUIDE_DATA_PATH = DATA_DIR / "material_reference_guide.json"
COMPANY_PROFILES_DATA_PATH = DATA_DIR / "company_profiles.json"
ACTIVE_COMPANY_PROFILE_DATA_PATH = DATA_DIR / "active_company_profile.json"

RESOURCE_UPLOADS_DIR = UPLOAD_DIR / "dashboard_resources"
DEPARTMENT_DOCUMENT_UPLOADS_DIR = UPLOAD_DIR / "department_documents"
SDS_UPLOADS_DIR = UPLOAD_DIR / "sds"
PROFILE_ASSETS_DIR = UPLOAD_DIR / "profile_assets"
ADMIN_PASSWORD_HASH_ITERATIONS = 310000

DEFAULT_ADMIN_PASSWORD_RECORD = {
    "algorithm": "pbkdf2_sha256",
    "iterations": ADMIN_PASSWORD_HASH_ITERATIONS,
    "salt": "CJGml7dy0992MK7Tv0K2XA==",
    "passwordHash": "cS4ZqOy19nxy1x7jCosP162N/1MufcWtGzuDvAblfA4=",
    "updatedAt": "",
    "updatedBy": "System",
}

DEFAULT_COMPANY_PROFILE = {
    "id": "default-profile",
    "profileName": "Default",
    "companyName": "Company Hub",
    "appName": "Internal Hub",
    "logoPath": "",
    "backgroundImagePath": "",
    "primaryColor": "#000000",
    "secondaryColor": "#ffffff",
    "accentColor": "#9ca3af",
    "warningColor": "#d1d5db",
    "backgroundColor": "#0a0a0a",
    "panelColor": "rgba(24,24,27,0.94)",
    "textColor": "#ffffff",
    "sparkPrimaryColor": "#ffffff",
    "sparkSecondaryColor": "#9ca3af",
    "sparkTertiaryColor": "#d1d5db",
    "backgroundOverlayStartColor": "#000000",
    "backgroundOverlayEndColor": "#1f1f1f",
}

DOING_STEEL_PROFILE = {
    "id": "doing-steel-profile",
    "profileName": "Doing Steel",
    "companyName": "Doing Steel",
    "appName": "Internal Hub",
    "logoPath": "",
    "backgroundImagePath": "",
    "primaryColor": "#0b0b0b",
    "secondaryColor": "#ffffff",
    "accentColor": "#dc2626",
    "warningColor": "#facc15",
    "backgroundColor": "#0a0a0a",
    "panelColor": "rgba(15,15,15,0.96)",
    "textColor": "#ffffff",
    "sparkPrimaryColor": "#dc2626",
    "sparkSecondaryColor": "#f97316",
    "sparkTertiaryColor": "#facc15",
    "backgroundOverlayStartColor": "#991b1b",
    "backgroundOverlayEndColor": "#111111",
}

DEFAULT_DASHBOARD_DATA = {
    "daysWithoutIncident": "",
    "lastSafetyMeeting": "",
    "nextSafetyMeeting": "",
    "currentSafetyAlert": "",
    "announcements": [],
    "currentJobOpenings": [],
    "employeeResources": [],
    "anniversaryEntries": [],
    "emergencyContacts": [],
    "adminNotifications": [],
    "employeeMessages": [],
}

DEFAULT_DOCUMENT_DEPARTMENTS = [
    {
        "id": "document-department-safety",
        "title": "Safety",
        "description": (
            "JSAs, incident procedures, training acknowledgements, and "
            "shop-floor safety references in one place."
        ),
        "sortOrder": 0,
        "createdAt": "",
        "updatedAt": "",
    },
    {
        "id": "document-department-human-resources",
        "title": "Human Resources",
        "description": (
            "Employee handbook, benefits information, onboarding paperwork, "
            "and people-process documents."
        ),
        "sortOrder": 1,
        "createdAt": "",
        "updatedAt": "",
    },
    {
        "id": "document-department-production",
        "title": "Production",
        "description": (
            "Standard work, setup guides, travelers, and production support "
            "documents for daily operations."
        ),
        "sortOrder": 2,
        "createdAt": "",
        "updatedAt": "",
    },
    {
        "id": "document-department-maintenance",
        "title": "Maintenance",
        "description": (
            "Preventive maintenance schedules, repair history, equipment logs, "
            "and request workflows."
        ),
        "sortOrder": 3,
        "createdAt": "",
        "updatedAt": "",
    },
    {
        "id": "document-department-quality",
        "title": "Quality",
        "description": (
            "Inspection criteria, corrective action references, quality forms, "
            "and process control documents."
        ),
        "sortOrder": 4,
        "createdAt": "",
        "updatedAt": "",
    },
    {
        "id": "document-department-engineering",
        "title": "Engineering",
        "description": (
            "Print references, process notes, change requests, and technical "
            "support documentation."
        ),
        "sortOrder": 5,
        "createdAt": "",
        "updatedAt": "",
    },
    {
        "id": "document-department-management",
        "title": "Management",
        "description": (
            "Policy updates, leadership communications, KPI support documents, "
            "and operational alignment materials."
        ),
        "sortOrder": 6,
        "createdAt": "",
        "updatedAt": "",
    },
]

LEGACY_FILE_MAPPINGS = (
    (ADMIN_AUDIT_LOG_PATH, LEGACY_DATA_DIR / "admin_audit_log.json"),
    (ADMIN_PASSWORD_DATA_PATH, LEGACY_DATA_DIR / "admin_password.json"),
    (DASHBOARD_DATA_PATH, LEGACY_DATA_DIR / "dashboard.json"),
    (FORM_SUBMISSIONS_DATA_PATH, LEGACY_DATA_DIR / "form_submissions.json"),
    (DEPARTMENT_DOCUMENTS_DATA_PATH, LEGACY_DATA_DIR / "department_documents.json"),
    (DOCUMENT_DEPARTMENTS_DATA_PATH, LEGACY_DATA_DIR / "document_departments.json"),
    (SDS_LIBRARY_DATA_PATH, LEGACY_DATA_DIR / "sds_library.json"),
    (COMPANY_DIRECTORY_DATA_PATH, LEGACY_DATA_DIR / "company_directory.json"),
    (HOLIDAY_CALENDAR_DATA_PATH, LEGACY_DATA_DIR / "holiday_calendar.json"),
    (
        TOOLS_EMERGENCY_CONTACTS_DATA_PATH,
        LEGACY_DATA_DIR / "tools_emergency_contacts.json",
    ),
    (PPE_MATRIX_DATA_PATH, LEGACY_DATA_DIR / "ppe_matrix.json"),
    (
        MATERIAL_REFERENCE_GUIDE_DATA_PATH,
        LEGACY_DATA_DIR / "material_reference_guide.json",
    ),
)

LEGACY_DIRECTORY_MAPPINGS = (
    (ADMIN_AUDIT_ARCHIVE_DIR, LEGACY_DATA_DIR / "admin_audit_log_archive"),
    (RESOURCE_UPLOADS_DIR, LEGACY_DATA_DIR / "resource_uploads"),
    (
        DEPARTMENT_DOCUMENT_UPLOADS_DIR,
        LEGACY_DATA_DIR / "department_document_uploads",
    ),
    (SDS_UPLOADS_DIR, LEGACY_DATA_DIR / "sds_uploads"),
    (PROFILE_ASSETS_DIR, LEGACY_DATA_DIR / "profile_assets"),
)

ensure_directory(DATA_DIR)
ensure_directory(UPLOAD_DIR)
ensure_directory(BACKUP_DIR)
ensure_directory(ADMIN_AUDIT_ARCHIVE_DIR)
ensure_directory(RESOURCE_UPLOADS_DIR)
ensure_directory(DEPARTMENT_DOCUMENT_UPLOADS_DIR)
ensure_directory(SDS_UPLOADS_DIR)
ensure_directory(PROFILE_ASSETS_DIR)

for target_path, source_path in LEGACY_FILE_MAPPINGS:
    copy_file_if_missing(target_path, source_path)

for target_directory, source_directory in LEGACY_DIRECTORY_MAPPINGS:
    copy_directory_contents_if_missing(target_directory, source_directory)

ensure_json_file(ADMIN_AUDIT_LOG_PATH, [])
ensure_json_file(ADMIN_PASSWORD_DATA_PATH, DEFAULT_ADMIN_PASSWORD_RECORD)
ensure_json_file(DASHBOARD_DATA_PATH, DEFAULT_DASHBOARD_DATA)
ensure_json_file(FORM_SUBMISSIONS_DATA_PATH, [])
ensure_json_file(DEPARTMENT_DOCUMENTS_DATA_PATH, [])
ensure_json_file(DOCUMENT_DEPARTMENTS_DATA_PATH, DEFAULT_DOCUMENT_DEPARTMENTS)
ensure_json_file(SDS_LIBRARY_DATA_PATH, [])
ensure_json_file(COMPANY_DIRECTORY_DATA_PATH, [])
ensure_json_file(HOLIDAY_CALENDAR_DATA_PATH, [])
ensure_json_file(TOOLS_EMERGENCY_CONTACTS_DATA_PATH, [])
ensure_json_file(PPE_MATRIX_DATA_PATH, [])
ensure_json_file(MATERIAL_REFERENCE_GUIDE_DATA_PATH, [])

default_company_profiles = []
company_profile_defaults = [DEFAULT_COMPANY_PROFILE, DOING_STEEL_PROFILE]
company_profile_ids = set()

for default_profile in company_profile_defaults:
    profile_id = str(default_profile.get("id", "")).strip()

    if not profile_id or profile_id in company_profile_ids:
        continue

    now = json.loads(
        json.dumps(
            {
                **default_profile,
                "createdAt": "",
                "updatedAt": "",
            }
        )
    )
    default_company_profiles.append(now)
    company_profile_ids.add(profile_id)

ensure_json_file(COMPANY_PROFILES_DATA_PATH, default_company_profiles)
ensure_json_file(
    ACTIVE_COMPANY_PROFILE_DATA_PATH,
    {
        "profileId": DEFAULT_COMPANY_PROFILE["id"],
        "profile": DEFAULT_COMPANY_PROFILE,
        "updatedAt": "",
    },
)
