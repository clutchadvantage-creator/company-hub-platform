from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import (
    BACKUP_DIR,
    COMPANY_PROFILES_DATA_PATH,
    CORS_ALLOWED_ORIGINS,
    DATA_DIR,
    DEPARTMENT_DOCUMENT_UPLOADS_DIR,
    FRONTEND_DIST_DIR,
    PROFILE_ASSETS_DIR,
    RESOURCE_UPLOADS_DIR,
    SDS_UPLOADS_DIR,
    UPLOAD_DIR,
)
from app.routes.company_profiles import router as company_profiles_router
from app.routes.admin import router as admin_router
from app.routes.dashboard import router as dashboard_router
from app.routes.documents import router as documents_router
from app.routes.forms import router as forms_router
from app.routes.resources import router as resources_router

app = FastAPI(title="Internal Company Hub API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(admin_router)
app.include_router(company_profiles_router)
app.include_router(dashboard_router)
app.include_router(documents_router)
app.include_router(forms_router)
app.include_router(resources_router)
app.mount("/resource-files", StaticFiles(directory=RESOURCE_UPLOADS_DIR), name="resource-files")
app.mount(
    "/department-document-files",
    StaticFiles(directory=DEPARTMENT_DOCUMENT_UPLOADS_DIR),
    name="department-document-files",
)
app.mount("/sds-files", StaticFiles(directory=SDS_UPLOADS_DIR), name="sds-files")
app.mount("/profile-assets", StaticFiles(directory=PROFILE_ASSETS_DIR), name="profile-assets")

BLOCKED_FRONTEND_PREFIXES = (
    "api/",
    "profile-assets/",
    "resource-files/",
    "department-document-files/",
    "sds-files/",
)


def build_frontend_file_response(requested_path: str = ""):
    index_path = FRONTEND_DIST_DIR / "index.html"

    if not FRONTEND_DIST_DIR.exists() or not index_path.exists():
        return None

    normalized_requested_path = requested_path.strip("/")

    if normalized_requested_path:
        candidate_path = (FRONTEND_DIST_DIR / normalized_requested_path).resolve()

        try:
            candidate_path.relative_to(FRONTEND_DIST_DIR.resolve())
        except ValueError as error:
            raise HTTPException(status_code=404, detail="Not found") from error

        if candidate_path.exists() and candidate_path.is_file():
            return FileResponse(candidate_path)

    return FileResponse(index_path)


@app.get("/", include_in_schema=False)
def root():
    frontend_response = build_frontend_file_response()

    if frontend_response is not None:
        return frontend_response

    return {"message": "Internal Company Hub API is running"}


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "Internal Company Hub API",
        "apiRunning": True,
        "dataDirectoryExists": DATA_DIR.exists(),
        "uploadDirectoryExists": UPLOAD_DIR.exists(),
        "backupDirectoryExists": BACKUP_DIR.exists(),
        "frontendDistExists": FRONTEND_DIST_DIR.exists(),
        "paths": {
            "dataDirectory": str(DATA_DIR),
            "companyProfilesPath": str(COMPANY_PROFILES_DATA_PATH),
            "uploadDirectory": str(UPLOAD_DIR),
            "backupDirectory": str(BACKUP_DIR),
            "frontendDistDirectory": str(FRONTEND_DIST_DIR),
        },
    }


@app.get("/{full_path:path}", include_in_schema=False)
def serve_frontend(full_path: str):
    normalized_path = str(full_path or "").strip("/")

    if normalized_path.startswith(BLOCKED_FRONTEND_PREFIXES):
        raise HTTPException(status_code=404, detail="Not found")

    frontend_response = build_frontend_file_response(normalized_path)

    if frontend_response is not None:
        return frontend_response

    raise HTTPException(status_code=404, detail="Not found")
