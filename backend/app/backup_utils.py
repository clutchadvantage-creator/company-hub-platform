import json
from datetime import datetime
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

from app.config import BACKUP_DIR, DATA_DIR, UPLOAD_DIR


def build_backup_file_name() -> str:
    timestamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    return f"internal-company-hub-backup-{timestamp}.zip"


def create_backup_archive() -> Path:
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    backup_path = BACKUP_DIR / build_backup_file_name()
    created_at = datetime.now().isoformat(timespec="seconds")
    manifest = {
        "createdAt": created_at,
        "includedDirectories": [
            str(DATA_DIR),
            str(UPLOAD_DIR),
        ],
    }

    with ZipFile(backup_path, "w", compression=ZIP_DEFLATED) as archive:
        archive.writestr("manifest.json", json.dumps(manifest, indent=2))

        for source_directory, archive_prefix in (
            (DATA_DIR, Path("data")),
            (UPLOAD_DIR, Path("uploads")),
        ):
            if not source_directory.exists():
                continue

            for source_path in source_directory.rglob("*"):
                if source_path.is_file():
                    archive.write(
                        source_path,
                        arcname=str(
                            archive_prefix / source_path.relative_to(source_directory)
                        ),
                    )

    return backup_path
