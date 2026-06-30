import base64
import hashlib
import hmac
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from uuid import uuid4

from fastapi import Header, HTTPException

from app.config import (
    ADMIN_AUDIT_ARCHIVE_DIR,
    ADMIN_AUDIT_LOG_PATH,
    ADMIN_AUDIT_LOG_RETENTION_DAYS,
    ADMIN_PASSWORD_DATA_PATH,
    ADMIN_PASSWORD_HASH_ITERATIONS,
    ADMIN_SESSION_MAX_AGE_SECONDS,
)

MAX_ACTIVE_AUDIT_LOG_ENTRIES = 750
MIN_ADMIN_PASSWORD_LENGTH = 10


def sanitize_admin_name(value: Any) -> str:
    return " ".join(str(value or "").split()).strip()


def _read_json_entry_list(file_path: Path) -> list[dict]:
    if not file_path.exists():
        return []

    try:
        with open(file_path, "r", encoding="utf-8") as file:
            data = json.load(file)
    except (OSError, json.JSONDecodeError):
        return []

    if not isinstance(data, list):
        return []

    return [entry for entry in data if isinstance(entry, dict)]


def _write_json_entry_list(file_path: Path, entries: list[dict]) -> None:
    file_path.parent.mkdir(parents=True, exist_ok=True)

    with open(file_path, "w", encoding="utf-8") as file:
        json.dump(entries, file, indent=2)


def _read_admin_password_record() -> dict:
    try:
        with open(ADMIN_PASSWORD_DATA_PATH, "r", encoding="utf-8") as file:
            record = json.load(file)
    except (OSError, json.JSONDecodeError) as error:
        raise HTTPException(
            status_code=500,
            detail="Unable to read the admin password settings.",
        ) from error

    if not isinstance(record, dict):
        raise HTTPException(
            status_code=500,
            detail="Admin password storage is not valid.",
        )

    return record


def _write_admin_password_record(record: dict) -> None:
    ADMIN_PASSWORD_DATA_PATH.parent.mkdir(parents=True, exist_ok=True)

    with open(ADMIN_PASSWORD_DATA_PATH, "w", encoding="utf-8") as file:
        json.dump(record, file, indent=2)


def _get_password_iterations(record: dict) -> int:
    try:
        iterations = int(record.get("iterations", ADMIN_PASSWORD_HASH_ITERATIONS))
    except (TypeError, ValueError) as error:
        raise HTTPException(
            status_code=500,
            detail="Admin password settings are invalid.",
        ) from error

    if iterations <= 0:
        raise HTTPException(
            status_code=500,
            detail="Admin password settings are invalid.",
        )

    return iterations


def _decode_password_bytes(value: str, field_name: str) -> bytes:
    try:
        return base64.b64decode(str(value or "").encode("utf-8"), validate=True)
    except Exception as error:  # noqa: BLE001 - we want a controlled auth failure
        raise HTTPException(
            status_code=500,
            detail=f"Admin password {field_name} is invalid.",
        ) from error


def _derive_password_hash(password: str, salt: bytes, iterations: int) -> bytes:
    return hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        iterations,
    )


def _build_password_record(password: str, updated_by: str) -> dict:
    salt = hashlib.sha256(f"{uuid4().hex}{datetime.now(timezone.utc).isoformat()}".encode("utf-8")).digest()[:16]
    iterations = ADMIN_PASSWORD_HASH_ITERATIONS
    password_hash = _derive_password_hash(password, salt, iterations)

    return {
        "algorithm": "pbkdf2_sha256",
        "iterations": iterations,
        "salt": base64.b64encode(salt).decode("utf-8"),
        "passwordHash": base64.b64encode(password_hash).decode("utf-8"),
        "updatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "updatedBy": sanitize_admin_name(updated_by) or "Admin",
    }


def _verify_password(password: Any, record: dict | None = None) -> bool:
    password_record = record if record is not None else _read_admin_password_record()
    provided_password = str(password or "")

    if not provided_password:
        return False

    salt = _decode_password_bytes(password_record.get("salt", ""), "salt")
    expected_hash = _decode_password_bytes(
        password_record.get("passwordHash", ""),
        "hash",
    )
    iterations = _get_password_iterations(password_record)
    computed_hash = _derive_password_hash(provided_password, salt, iterations)

    return hmac.compare_digest(computed_hash, expected_hash)


def _build_session_signing_key(record: dict | None = None) -> bytes:
    password_record = record if record is not None else _read_admin_password_record()
    secret_material = "|".join(
        [
            str(password_record.get("algorithm", "")),
            str(_get_password_iterations(password_record)),
            str(password_record.get("salt", "")),
            str(password_record.get("passwordHash", "")),
        ]
    )

    return hashlib.sha256(secret_material.encode("utf-8")).digest()


def verify_admin_credentials(name: Any, password: Any) -> str:
    admin_name = sanitize_admin_name(name)

    if not admin_name:
        raise HTTPException(status_code=400, detail="Admin name is required")

    if not _verify_password(password):
        raise HTTPException(status_code=401, detail="Invalid admin password")

    return admin_name


def change_admin_password(
    *,
    requested_name: Any,
    current_password: Any,
    new_password: Any,
    session_admin_name: str,
) -> str:
    admin_name = sanitize_admin_name(requested_name)
    active_session_name = sanitize_admin_name(session_admin_name)
    next_password = str(new_password or "")
    current_password_value = str(current_password or "")

    if not admin_name:
        raise HTTPException(status_code=400, detail="Admin name is required")

    if admin_name != active_session_name:
        raise HTTPException(
            status_code=403,
            detail="Enter the same admin name that is signed in before changing the password.",
        )

    if not _verify_password(current_password_value):
        raise HTTPException(
            status_code=400,
            detail="Current admin password is incorrect.",
        )

    if len(next_password) < MIN_ADMIN_PASSWORD_LENGTH or not next_password.strip():
        raise HTTPException(
            status_code=400,
            detail=(
                f"New admin password must be at least "
                f"{MIN_ADMIN_PASSWORD_LENGTH} characters long."
            ),
        )

    if next_password == current_password_value:
        raise HTTPException(
            status_code=400,
            detail="New admin password must be different from the current password.",
        )

    updated_record = _build_password_record(next_password, admin_name)
    _write_admin_password_record(updated_record)

    return admin_name


def _encode_payload(payload: dict) -> str:
    payload_bytes = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    return base64.urlsafe_b64encode(payload_bytes).decode("utf-8").rstrip("=")


def _decode_payload(encoded_payload: str) -> dict:
    padding = "=" * (-len(encoded_payload) % 4)
    payload_bytes = base64.urlsafe_b64decode(f"{encoded_payload}{padding}")
    return json.loads(payload_bytes.decode("utf-8"))


def _sign_payload(encoded_payload: str) -> str:
    return hmac.new(
        _build_session_signing_key(),
        encoded_payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def build_admin_session(admin_name: str) -> dict:
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(seconds=ADMIN_SESSION_MAX_AGE_SECONDS)
    token_payload = {
        "adminName": admin_name,
        "issuedAt": now.isoformat(),
        "expiresAt": expires_at.isoformat(),
    }
    encoded_payload = _encode_payload(token_payload)
    signature = _sign_payload(encoded_payload)

    return {
        "adminName": admin_name,
        "token": f"{encoded_payload}.{signature}",
        "loggedInAt": now.isoformat(),
        "expiresAt": expires_at.isoformat(),
    }


def verify_admin_token(token: str | None) -> dict:
    if not token:
        raise HTTPException(status_code=401, detail="Admin sign-in is required")

    try:
        encoded_payload, signature = token.split(".", 1)
    except ValueError as error:
        raise HTTPException(status_code=401, detail="Invalid admin session") from error

    expected_signature = _sign_payload(encoded_payload)

    if not hmac.compare_digest(signature, expected_signature):
        raise HTTPException(status_code=401, detail="Invalid admin session")

    try:
        payload = _decode_payload(encoded_payload)
    except (ValueError, json.JSONDecodeError) as error:
        raise HTTPException(status_code=401, detail="Invalid admin session") from error

    admin_name = sanitize_admin_name(payload.get("adminName"))

    if not admin_name:
        raise HTTPException(status_code=401, detail="Invalid admin session")

    expires_at_raw = str(payload.get("expiresAt", "")).strip()

    try:
        expires_at = datetime.fromisoformat(expires_at_raw)
    except ValueError as error:
        raise HTTPException(status_code=401, detail="Invalid admin session") from error

    if expires_at <= datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Admin session expired")

    return payload


def require_admin_name(
    admin_token: str | None = Header(default=None, alias="X-Admin-Token"),
) -> str:
    session_payload = verify_admin_token(admin_token)
    return sanitize_admin_name(session_payload.get("adminName")) or "Admin"


def _parse_audit_timestamp(value: Any) -> datetime | None:
    timestamp_value = str(value or "").strip()

    if not timestamp_value:
        return None

    try:
        return datetime.fromisoformat(timestamp_value)
    except ValueError:
        return None


def _sort_audit_entries(entries: list[dict]) -> list[dict]:
    return sorted(
        entries,
        key=lambda entry: _parse_audit_timestamp(entry.get("occurredAt"))
        or datetime.min,
        reverse=True,
    )


def _archive_audit_entries(entries: list[dict]) -> None:
    if not entries:
        return

    entries_by_file: dict[Path, list[dict]] = {}

    for entry in entries:
        occurred_at = _parse_audit_timestamp(entry.get("occurredAt")) or datetime.now()
        archive_file_path = (
            ADMIN_AUDIT_ARCHIVE_DIR / f"audit-log-{occurred_at.strftime('%Y-%m')}.json"
        )
        entries_by_file.setdefault(archive_file_path, []).append(entry)

    for archive_file_path, archive_entries in entries_by_file.items():
        existing_entries = _read_json_entry_list(archive_file_path)
        existing_entry_ids = {
            str(entry.get("id")).strip()
            for entry in existing_entries
            if str(entry.get("id", "")).strip()
        }

        merged_entries = existing_entries + [
            entry
            for entry in archive_entries
            if str(entry.get("id", "")).strip() not in existing_entry_ids
        ]

        _write_json_entry_list(archive_file_path, _sort_audit_entries(merged_entries))


def _split_active_and_archived_entries(entries: list[dict]) -> tuple[list[dict], list[dict]]:
    cutoff_date = datetime.now() - timedelta(days=ADMIN_AUDIT_LOG_RETENTION_DAYS)
    active_entries: list[dict] = []
    archive_entries: list[dict] = []

    for entry in entries:
        occurred_at = _parse_audit_timestamp(entry.get("occurredAt"))

        if occurred_at and occurred_at < cutoff_date:
            archive_entries.append(entry)
        else:
            active_entries.append(entry)

    active_entries = _sort_audit_entries(active_entries)

    if len(active_entries) > MAX_ACTIVE_AUDIT_LOG_ENTRIES:
        archive_entries.extend(active_entries[MAX_ACTIVE_AUDIT_LOG_ENTRIES:])
        active_entries = active_entries[:MAX_ACTIVE_AUDIT_LOG_ENTRIES]

    return active_entries, archive_entries


def _sync_audit_log_storage(entries: list[dict] | None = None) -> list[dict]:
    current_entries = (
        entries
        if entries is not None
        else _read_json_entry_list(ADMIN_AUDIT_LOG_PATH)
    )
    current_entries = [entry for entry in current_entries if isinstance(entry, dict)]

    active_entries, archive_entries = _split_active_and_archived_entries(current_entries)

    if archive_entries:
        _archive_audit_entries(archive_entries)

    if current_entries != active_entries:
        _write_json_entry_list(ADMIN_AUDIT_LOG_PATH, active_entries)

    return active_entries


def read_audit_log() -> list[dict]:
    return _sync_audit_log_storage()


def write_audit_log(entries: list[dict]) -> None:
    _sync_audit_log_storage(entries)


def log_audit_event(
    *,
    actor_name: str,
    action: str,
    category: str = "General",
    details: str = "",
) -> dict:
    log_entry = {
        "id": f"log-{uuid4().hex[:12]}",
        "actorName": sanitize_admin_name(actor_name) or "System",
        "action": str(action or "").strip() or "Updated content",
        "category": str(category or "").strip() or "General",
        "details": str(details or "").strip(),
        "occurredAt": datetime.now().isoformat(timespec="seconds"),
    }

    entries = read_audit_log()
    entries.insert(0, log_entry)
    write_audit_log(entries)

    return log_entry


def get_recent_audit_logs(limit: int = 100) -> list[dict]:
    safe_limit = max(1, min(limit, 250))
    return read_audit_log()[:safe_limit]


def get_audit_log_summary() -> dict:
    active_entries = read_audit_log()
    archive_file_paths = sorted(ADMIN_AUDIT_ARCHIVE_DIR.glob("audit-log-*.json"))
    archive_entry_count = sum(
        len(_read_json_entry_list(file_path)) for file_path in archive_file_paths
    )

    return {
        "activeEntryCount": len(active_entries),
        "archiveEntryCount": archive_entry_count,
        "archiveFileCount": len(archive_file_paths),
        "retentionDays": ADMIN_AUDIT_LOG_RETENTION_DAYS,
        "activeEntryCap": MAX_ACTIVE_AUDIT_LOG_ENTRIES,
    }
