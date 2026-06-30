from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request

from app.admin_utils import log_audit_event
from app.company_profiles import (
    ALLOWED_BACKGROUND_EXTENSIONS,
    ALLOWED_LOGO_EXTENSIONS,
    MAX_BACKGROUND_FILE_SIZE_BYTES,
    MAX_LOGO_FILE_SIZE_BYTES,
    activate_profile,
    build_default_profile_response,
    build_profile_record,
    copy_profile_asset_if_missing,
    delete_profile_asset,
    determine_active_profile,
    find_profile_or_404,
    load_company_profiles,
    normalize_profile_response,
    save_active_profile_state,
    save_company_profiles,
    store_profile_asset,
)
from app.config import (
    ACTIVE_COMPANY_PROFILE_DATA_PATH,
    DEFAULT_COMPANY_PROFILE,
    DOING_STEEL_PROFILE,
    FRONTEND_ASSETS_DIR,
)

router = APIRouter(prefix="/api/company-profiles", tags=["Company Profiles"])

DEFAULT_DOING_STEEL_LOGO_SOURCE = FRONTEND_ASSETS_DIR / "doing-steel-logo.png"
DEFAULT_DOING_STEEL_BACKGROUND_SOURCE = FRONTEND_ASSETS_DIR / "diamondplate.jpg"


def is_default_profile_id(profile_id: str) -> bool:
    return str(profile_id or "").strip() == DEFAULT_COMPANY_PROFILE["id"]


def ensure_profile_is_editable(profile_id: str) -> None:
    if is_default_profile_id(profile_id):
        raise HTTPException(
            status_code=400,
            detail="The default company profile is locked and cannot be edited.",
        )


def build_locked_default_profile(existing_profile: dict | None = None) -> dict:
    existing_profile = existing_profile or {}
    now = datetime.now().isoformat(timespec="seconds")

    return {
        **existing_profile,
        **DEFAULT_COMPANY_PROFILE,
        "createdAt": existing_profile.get("createdAt") or now,
        "updatedAt": now,
    }


def build_doing_steel_profile_record() -> dict:
    now = datetime.now().isoformat(timespec="seconds")

    return {
        **DOING_STEEL_PROFILE,
        "logoPath": copy_profile_asset_if_missing(
            DEFAULT_DOING_STEEL_LOGO_SOURCE,
            "doing-steel-logo.png",
        ),
        "backgroundImagePath": copy_profile_asset_if_missing(
            DEFAULT_DOING_STEEL_BACKGROUND_SOURCE,
            "doing-steel-diamondplate.jpg",
        ),
        "createdAt": now,
        "updatedAt": now,
    }


def ensure_company_profile_defaults() -> list[dict]:
    profiles = load_company_profiles()
    next_profiles = []
    profile_ids = set()
    did_change = False

    for profile in profiles:
        profile_id = str(profile.get("id", "")).strip()

        if not profile_id or profile_id in profile_ids:
            did_change = True
            continue

        if is_default_profile_id(profile_id):
            if profile.get("logoPath"):
                delete_profile_asset(profile.get("logoPath", ""))

            if profile.get("backgroundImagePath"):
                delete_profile_asset(profile.get("backgroundImagePath", ""))

            locked_default_profile = build_locked_default_profile(profile)

            if locked_default_profile != profile:
                did_change = True

            next_profiles.append(locked_default_profile)
            profile_ids.add(profile_id)
            continue

        next_profiles.append(profile)
        profile_ids.add(profile_id)

    profiles = next_profiles

    if DEFAULT_COMPANY_PROFILE["id"] not in profile_ids:
        profiles.append(build_locked_default_profile())
        profile_ids.add(DEFAULT_COMPANY_PROFILE["id"])
        did_change = True

    if DOING_STEEL_PROFILE["id"] not in profile_ids:
        profiles.append(build_doing_steel_profile_record())
        did_change = True

    if did_change:
        save_company_profiles(profiles)

    return profiles


def build_profiles_response(profiles: list[dict], request: Request) -> dict:
    active_state = determine_active_profile(profiles)

    return {
        "items": [normalize_profile_response(profile, request) for profile in profiles],
        "activeProfileId": active_state.get("profileId", ""),
        "activeProfile": normalize_profile_response(active_state.get("profile", {}), request),
        "defaultProfile": build_default_profile_response(request),
    }


@router.get("")
def get_company_profiles(request: Request):
    profiles = ensure_company_profile_defaults()
    return build_profiles_response(profiles, request)


@router.get("/active")
def get_active_company_profile(request: Request):
    profiles = ensure_company_profile_defaults()
    active_state = determine_active_profile(profiles)

    return {
        "profileId": active_state.get("profileId", ""),
        "profile": normalize_profile_response(active_state.get("profile", {}), request),
        "defaultProfile": build_default_profile_response(request),
    }


@router.post("")
def create_company_profile(payload: dict, request: Request):
    profiles = ensure_company_profile_defaults()
    new_profile = build_profile_record(payload)
    profiles.append(new_profile)
    save_company_profiles(profiles)

    log_audit_event(
        actor_name="Profile Manager",
        action=f"Created appearance profile {new_profile.get('profileName', 'Profile')}",
        category="Appearance",
        details=(
            f"Company profile saved for {new_profile.get('companyName') or 'Company Hub'}."
        ),
    )

    return {
        "message": "Company profile created successfully.",
        "profile": normalize_profile_response(new_profile, request),
    }


@router.put("/{profile_id}")
def update_company_profile(profile_id: str, payload: dict, request: Request):
    profiles = ensure_company_profile_defaults()
    profile_index, existing_profile = find_profile_or_404(profiles, profile_id)
    ensure_profile_is_editable(profile_id)
    updated_profile = build_profile_record(payload, existing_profile)
    profiles[profile_index] = updated_profile
    save_company_profiles(profiles)

    active_state = determine_active_profile(profiles)

    if active_state.get("profileId") == updated_profile.get("id"):
        save_active_profile_state(
            profile_id=updated_profile.get("id", ""),
            profile=updated_profile,
        )

    log_audit_event(
        actor_name="Profile Manager",
        action=f"Updated appearance profile {updated_profile.get('profileName', 'Profile')}",
        category="Appearance",
        details="Profile colors, naming, or assets were updated.",
    )

    return {
        "message": "Company profile updated successfully.",
        "profile": normalize_profile_response(updated_profile, request),
    }


@router.delete("/{profile_id}")
def delete_company_profile(profile_id: str):
    profiles = ensure_company_profile_defaults()
    profile_index, profile = find_profile_or_404(profiles, profile_id)

    if profile.get("id") == DEFAULT_COMPANY_PROFILE["id"]:
        raise HTTPException(
            status_code=400,
            detail="The default neutral profile cannot be deleted.",
        )

    delete_profile_asset(profile.get("logoPath", ""))
    delete_profile_asset(profile.get("backgroundImagePath", ""))

    del profiles[profile_index]
    save_company_profiles(profiles)

    active_state = determine_active_profile(profiles)

    if active_state.get("profileId") == profile.get("id"):
        save_active_profile_state(profile_id="", profile=DEFAULT_COMPANY_PROFILE)

    log_audit_event(
        actor_name="Profile Manager",
        action=f"Deleted appearance profile {profile.get('profileName', 'Profile')}",
        category="Appearance",
        details="The saved profile and any attached uploaded assets were removed.",
    )

    return {"message": "Company profile deleted successfully."}


@router.post("/{profile_id}/activate")
def activate_company_profile(profile_id: str, request: Request):
    profiles = ensure_company_profile_defaults()
    active_state = activate_profile(profiles, profile_id)

    log_audit_event(
        actor_name="Profile Manager",
        action=(
            f"Activated appearance profile {active_state.get('profile', {}).get('profileName', 'Profile')}"
        ),
        category="Appearance",
        details="The active company appearance profile was switched.",
    )

    return {
        "message": "Company profile activated successfully.",
        "profileId": active_state.get("profileId", ""),
        "profile": normalize_profile_response(active_state.get("profile", {}), request),
    }


@router.post("/{profile_id}/logo")
async def upload_company_profile_logo(profile_id: str, request: Request):
    profiles = ensure_company_profile_defaults()
    profile_index, existing_profile = find_profile_or_404(profiles, profile_id)
    ensure_profile_is_editable(profile_id)
    file_name = str(request.headers.get("x-file-name", "")).strip()

    if not file_name:
        raise HTTPException(status_code=400, detail="Logo file name is required.")

    file_bytes = await request.body()

    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded logo file is empty.")

    logo_path = store_profile_asset(
        profile_id=profile_id,
        file_name=file_name,
        file_bytes=file_bytes,
        allowed_extensions=ALLOWED_LOGO_EXTENSIONS,
        max_file_size_bytes=MAX_LOGO_FILE_SIZE_BYTES,
        asset_prefix="logo",
    )

    previous_logo_path = existing_profile.get("logoPath", "")
    updated_profile = {
        **existing_profile,
        "logoPath": logo_path,
        "updatedAt": datetime.now().isoformat(timespec="seconds"),
    }
    profiles[profile_index] = updated_profile
    save_company_profiles(profiles)

    if previous_logo_path and previous_logo_path != logo_path:
        delete_profile_asset(previous_logo_path)

    active_state = determine_active_profile(profiles)

    if active_state.get("profileId") == updated_profile.get("id"):
        save_active_profile_state(
            profile_id=updated_profile.get("id", ""),
            profile=updated_profile,
        )

    return {
        "message": "Company logo uploaded successfully.",
        "profile": normalize_profile_response(updated_profile, request),
    }


@router.post("/{profile_id}/background")
async def upload_company_profile_background(profile_id: str, request: Request):
    profiles = ensure_company_profile_defaults()
    profile_index, existing_profile = find_profile_or_404(profiles, profile_id)
    ensure_profile_is_editable(profile_id)
    file_name = str(request.headers.get("x-file-name", "")).strip()

    if not file_name:
        raise HTTPException(status_code=400, detail="Background file name is required.")

    file_bytes = await request.body()

    if not file_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded background image is empty.",
        )

    background_image_path = store_profile_asset(
        profile_id=profile_id,
        file_name=file_name,
        file_bytes=file_bytes,
        allowed_extensions=ALLOWED_BACKGROUND_EXTENSIONS,
        max_file_size_bytes=MAX_BACKGROUND_FILE_SIZE_BYTES,
        asset_prefix="background",
    )

    previous_background_path = existing_profile.get("backgroundImagePath", "")
    updated_profile = {
        **existing_profile,
        "backgroundImagePath": background_image_path,
        "updatedAt": datetime.now().isoformat(timespec="seconds"),
    }
    profiles[profile_index] = updated_profile
    save_company_profiles(profiles)

    if previous_background_path and previous_background_path != background_image_path:
        delete_profile_asset(previous_background_path)

    active_state = determine_active_profile(profiles)

    if active_state.get("profileId") == updated_profile.get("id"):
        save_active_profile_state(
            profile_id=updated_profile.get("id", ""),
            profile=updated_profile,
        )

    return {
        "message": "Background image uploaded successfully.",
        "profile": normalize_profile_response(updated_profile, request),
    }


@router.post("/{profile_id}/clear-assets")
def clear_company_profile_assets(profile_id: str, request: Request):
    profiles = ensure_company_profile_defaults()
    profile_index, existing_profile = find_profile_or_404(profiles, profile_id)
    ensure_profile_is_editable(profile_id)

    delete_profile_asset(existing_profile.get("logoPath", ""))
    delete_profile_asset(existing_profile.get("backgroundImagePath", ""))

    updated_profile = {
        **existing_profile,
        "logoPath": "",
        "backgroundImagePath": "",
        "updatedAt": datetime.now().isoformat(timespec="seconds"),
    }
    profiles[profile_index] = updated_profile
    save_company_profiles(profiles)

    active_state = determine_active_profile(profiles)

    if active_state.get("profileId") == updated_profile.get("id"):
        save_active_profile_state(
            profile_id=updated_profile.get("id", ""),
            profile=updated_profile,
        )

    log_audit_event(
        actor_name="Profile Manager",
        action=f"Cleared appearance assets from {updated_profile.get('profileName', 'Profile')}",
        category="Appearance",
        details="The uploaded logo and background image were removed from the saved profile.",
    )

    return {
        "message": "Profile logo and background were cleared successfully.",
        "profile": normalize_profile_response(updated_profile, request),
    }
