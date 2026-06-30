from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse

from app.admin_utils import (
    change_admin_password,
    get_audit_log_summary,
    build_admin_session,
    get_recent_audit_logs,
    log_audit_event,
    require_admin_name,
    verify_admin_credentials,
)
from app.backup_utils import create_backup_archive

router = APIRouter(prefix="/api/admin", tags=["Admin"])


@router.post("/login")
def login_admin(payload: dict):
    admin_name = verify_admin_credentials(
        payload.get("name", ""),
        payload.get("password", ""),
    )
    session = build_admin_session(admin_name)

    log_audit_event(
        actor_name=admin_name,
        action="Signed in to the admin workspace",
        category="Authentication",
        details="Admin credentials were verified for the shared admin workspace.",
    )

    return {
        "message": "Admin access granted",
        "session": session,
    }


@router.post("/password")
def update_admin_password(
    payload: dict,
    session_admin_name: str = Depends(require_admin_name),
):
    admin_name = change_admin_password(
        requested_name=payload.get("name", ""),
        current_password=payload.get("currentPassword", ""),
        new_password=payload.get("newPassword", ""),
        session_admin_name=session_admin_name,
    )
    session = build_admin_session(admin_name)

    log_audit_event(
        actor_name=admin_name,
        action="Admin password changed",
        category="Security",
        details="The shared admin password was updated and existing sessions were rotated.",
    )

    return {
        "message": "Admin password updated successfully.",
        "session": session,
    }


@router.get("/logs")
def get_admin_logs(limit: int = 100, _: str = Depends(require_admin_name)):
    return {
        "logs": get_recent_audit_logs(limit),
        "summary": get_audit_log_summary(),
    }


@router.post("/backup/create")
def create_admin_backup(admin_name: str = Depends(require_admin_name)):
    backup_path = create_backup_archive()

    log_audit_event(
        actor_name=admin_name,
        action="Created a system backup",
        category="Deployment",
        details=f"Backup archive saved as {backup_path.name}.",
    )

    return {
        "message": "Backup archive created successfully.",
        "backupFileName": backup_path.name,
        "backupPath": str(backup_path),
    }


@router.get("/backup")
def download_admin_backup(admin_name: str = Depends(require_admin_name)):
    backup_path = create_backup_archive()

    log_audit_event(
        actor_name=admin_name,
        action="Downloaded a system backup",
        category="Deployment",
        details=f"Backup archive downloaded as {backup_path.name}.",
    )

    return FileResponse(
        backup_path,
        media_type="application/zip",
        filename=backup_path.name,
    )
