import json
import re
import shutil
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, Request

from app.config import (
    ACTIVE_COMPANY_PROFILE_DATA_PATH,
    COMPANY_PROFILES_DATA_PATH,
    DEFAULT_COMPANY_PROFILE,
    PROFILE_ASSETS_DIR,
)

ALLOWED_LOGO_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".svg"}
ALLOWED_BACKGROUND_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
MAX_LOGO_FILE_SIZE_BYTES = 4 * 1024 * 1024
MAX_BACKGROUND_FILE_SIZE_BYTES = 8 * 1024 * 1024


def normalize_text(value) -> str:
    return " ".join(str(value or "").split()).strip()


def read_json_file(file_path: Path, fallback_value):
    if not file_path.exists():
        return fallback_value

    try:
        with open(file_path, "r", encoding="utf-8") as file:
            return json.load(file)
    except (OSError, json.JSONDecodeError):
        return fallback_value


def write_json_file(file_path: Path, value) -> None:
    file_path.parent.mkdir(parents=True, exist_ok=True)

    with open(file_path, "w", encoding="utf-8") as file:
        json.dump(value, file, indent=2)


def sanitize_uploaded_file_name(file_name: str, fallback_stem: str) -> tuple[str, str]:
    original_path = Path(file_name)
    safe_stem = re.sub(r"[^A-Za-z0-9_-]+", "-", original_path.stem).strip("-")
    safe_suffix = re.sub(r"[^A-Za-z0-9.]+", "", original_path.suffix).lower()

    if not safe_stem:
        safe_stem = fallback_stem

    if not safe_suffix:
        safe_suffix = ".bin"

    return safe_stem, safe_suffix


def normalize_color(value, fallback_value: str) -> str:
    normalized_value = str(value or "").strip()
    return normalized_value or fallback_value


def normalize_profile_payload(payload: dict, existing_profile: dict | None = None) -> dict:
    source_profile = existing_profile or DEFAULT_COMPANY_PROFILE

    return {
        "profileName": normalize_text(
            payload.get("profileName", source_profile.get("profileName", "Default"))
        )
        or source_profile.get("profileName", "Default"),
        "companyName": normalize_text(
            payload.get("companyName", source_profile.get("companyName", "Company Hub"))
        )
        or source_profile.get("companyName", "Company Hub"),
        "appName": normalize_text(
            payload.get("appName", source_profile.get("appName", "Internal Hub"))
        )
        or source_profile.get("appName", "Internal Hub"),
        "logoPath": normalize_text(
            payload.get("logoPath", source_profile.get("logoPath", ""))
        ),
        "backgroundImagePath": normalize_text(
            payload.get(
                "backgroundImagePath",
                source_profile.get("backgroundImagePath", ""),
            )
        ),
        "primaryColor": normalize_color(
            payload.get("primaryColor"),
            source_profile.get("primaryColor", DEFAULT_COMPANY_PROFILE["primaryColor"]),
        ),
        "secondaryColor": normalize_color(
            payload.get("secondaryColor"),
            source_profile.get(
                "secondaryColor",
                DEFAULT_COMPANY_PROFILE["secondaryColor"],
            ),
        ),
        "accentColor": normalize_color(
            payload.get("accentColor"),
            source_profile.get("accentColor", DEFAULT_COMPANY_PROFILE["accentColor"]),
        ),
        "warningColor": normalize_color(
            payload.get("warningColor"),
            source_profile.get("warningColor", DEFAULT_COMPANY_PROFILE["warningColor"]),
        ),
        "backgroundColor": normalize_color(
            payload.get("backgroundColor"),
            source_profile.get(
                "backgroundColor",
                DEFAULT_COMPANY_PROFILE["backgroundColor"],
            ),
        ),
        "panelColor": normalize_color(
            payload.get("panelColor"),
            source_profile.get("panelColor", DEFAULT_COMPANY_PROFILE["panelColor"]),
        ),
        "textColor": normalize_color(
            payload.get("textColor"),
            source_profile.get("textColor", DEFAULT_COMPANY_PROFILE["textColor"]),
        ),
        "sparkPrimaryColor": normalize_color(
            payload.get("sparkPrimaryColor"),
            source_profile.get(
                "sparkPrimaryColor",
                DEFAULT_COMPANY_PROFILE["sparkPrimaryColor"],
            ),
        ),
        "sparkSecondaryColor": normalize_color(
            payload.get("sparkSecondaryColor"),
            source_profile.get(
                "sparkSecondaryColor",
                DEFAULT_COMPANY_PROFILE["sparkSecondaryColor"],
            ),
        ),
        "sparkTertiaryColor": normalize_color(
            payload.get("sparkTertiaryColor"),
            source_profile.get(
                "sparkTertiaryColor",
                DEFAULT_COMPANY_PROFILE["sparkTertiaryColor"],
            ),
        ),
        "backgroundOverlayStartColor": normalize_color(
            payload.get("backgroundOverlayStartColor"),
            source_profile.get(
                "backgroundOverlayStartColor",
                DEFAULT_COMPANY_PROFILE["backgroundOverlayStartColor"],
            ),
        ),
        "backgroundOverlayEndColor": normalize_color(
            payload.get("backgroundOverlayEndColor"),
            source_profile.get(
                "backgroundOverlayEndColor",
                DEFAULT_COMPANY_PROFILE["backgroundOverlayEndColor"],
            ),
        ),
    }


def load_company_profiles() -> list[dict]:
    data = read_json_file(COMPANY_PROFILES_DATA_PATH, [])

    if not isinstance(data, list):
        return []

    return [item for item in data if isinstance(item, dict)]


def save_company_profiles(profiles: list[dict]) -> None:
    write_json_file(COMPANY_PROFILES_DATA_PATH, profiles)


def build_asset_url(request: Request, asset_path: str) -> str:
    normalized_path = normalize_text(asset_path).lstrip("/")

    if not normalized_path:
        return ""

    base_url = str(request.base_url).rstrip("/")
    return f"{base_url}/{normalized_path}"


def normalize_profile_response(profile: dict, request: Request | None = None) -> dict:
    normalized_profile = {
        **DEFAULT_COMPANY_PROFILE,
        **profile,
    }

    logo_path = normalize_text(normalized_profile.get("logoPath", ""))
    background_image_path = normalize_text(
        normalized_profile.get("backgroundImagePath", "")
    )

    normalized_profile["logoPath"] = logo_path
    normalized_profile["backgroundImagePath"] = background_image_path
    normalized_profile["logoUrl"] = build_asset_url(request, logo_path) if request else logo_path
    normalized_profile["backgroundImageUrl"] = (
        build_asset_url(request, background_image_path) if request else background_image_path
    )

    return normalized_profile


def build_default_profile_response(request: Request | None = None) -> dict:
    return normalize_profile_response(DEFAULT_COMPANY_PROFILE, request)


def find_profile_or_404(profiles: list[dict], profile_id: str) -> tuple[int, dict]:
    normalized_profile_id = normalize_text(profile_id)

    for index, profile in enumerate(profiles):
        if normalize_text(profile.get("id", "")) == normalized_profile_id:
            return index, profile

    raise HTTPException(status_code=404, detail="Company profile not found.")


def load_active_profile_state() -> dict:
    state = read_json_file(ACTIVE_COMPANY_PROFILE_DATA_PATH, {})
    return state if isinstance(state, dict) else {}


def save_active_profile_state(*, profile_id: str, profile: dict) -> dict:
    active_state = {
        "profileId": normalize_text(profile_id),
        "profile": profile,
        "updatedAt": datetime.now().isoformat(timespec="seconds"),
    }
    write_json_file(ACTIVE_COMPANY_PROFILE_DATA_PATH, active_state)
    return active_state


def determine_active_profile(profiles: list[dict]) -> dict:
    active_state = load_active_profile_state()
    active_profile_id = normalize_text(active_state.get("profileId", ""))

    if active_profile_id:
        for profile in profiles:
            if normalize_text(profile.get("id", "")) == active_profile_id:
                refreshed_state = save_active_profile_state(
                    profile_id=active_profile_id,
                    profile=profile,
                )
                return {
                    "profileId": active_profile_id,
                    "profile": profile,
                    "updatedAt": refreshed_state.get("updatedAt", ""),
                }

    stored_profile = active_state.get("profile")

    if isinstance(stored_profile, dict) and normalize_text(stored_profile.get("id", "")):
        return {
            "profileId": normalize_text(stored_profile.get("id", "")),
            "profile": stored_profile,
            "updatedAt": normalize_text(active_state.get("updatedAt", "")),
        }

    return {
        "profileId": "",
        "profile": DEFAULT_COMPANY_PROFILE,
        "updatedAt": normalize_text(active_state.get("updatedAt", "")),
    }


def activate_profile(profiles: list[dict], profile_id: str) -> dict:
    _, profile = find_profile_or_404(profiles, profile_id)
    return save_active_profile_state(profile_id=profile.get("id", ""), profile=profile)


def build_profile_record(payload: dict, existing_profile: dict | None = None) -> dict:
    now = datetime.now().isoformat(timespec="seconds")
    normalized_values = normalize_profile_payload(payload, existing_profile)

    if existing_profile:
        return {
            **existing_profile,
            **normalized_values,
            "updatedAt": now,
        }

    return {
        "id": f"profile-{uuid4().hex[:12]}",
        **normalized_values,
        "createdAt": now,
        "updatedAt": now,
    }


def get_profile_asset_file_path(asset_path: str) -> Path | None:
    normalized_path = normalize_text(asset_path).lstrip("/")

    if not normalized_path.startswith("profile-assets/"):
        return None

    stored_file_name = normalized_path.split("/", 1)[1]
    target_path = (PROFILE_ASSETS_DIR / stored_file_name).resolve()

    try:
        target_path.relative_to(PROFILE_ASSETS_DIR.resolve())
    except ValueError:
        return None

    return target_path


def delete_profile_asset(asset_path: str) -> None:
    asset_file_path = get_profile_asset_file_path(asset_path)

    if asset_file_path and asset_file_path.exists():
        asset_file_path.unlink()


def store_profile_asset(
    *,
    profile_id: str,
    file_name: str,
    file_bytes: bytes,
    allowed_extensions: set[str],
    max_file_size_bytes: int,
    asset_prefix: str,
) -> str:
    if len(file_bytes) > max_file_size_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is too large.",
        )

    safe_stem, safe_suffix = sanitize_uploaded_file_name(file_name, asset_prefix)

    if safe_suffix.lower() not in allowed_extensions:
        allowed_labels = ", ".join(sorted(extension.replace(".", "") for extension in allowed_extensions))
        raise HTTPException(
            status_code=400,
            detail=f"Allowed file types: {allowed_labels}.",
        )

    stored_file_name = (
        f"{asset_prefix}-{normalize_text(profile_id) or 'profile'}-"
        f"{datetime.now().strftime('%Y%m%d%H%M%S')}-{safe_stem}-{uuid4().hex[:8]}"
        f"{safe_suffix.lower()}"
    )
    stored_file_path = PROFILE_ASSETS_DIR / stored_file_name

    with open(stored_file_path, "wb") as file:
        file.write(file_bytes)

    return f"profile-assets/{stored_file_name}"


def copy_profile_asset_if_missing(source_path: Path, target_file_name: str) -> str:
    target_path = PROFILE_ASSETS_DIR / target_file_name

    if not target_path.exists() and source_path.exists():
        target_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source_path, target_path)

    return f"profile-assets/{target_file_name}" if target_path.exists() else ""
