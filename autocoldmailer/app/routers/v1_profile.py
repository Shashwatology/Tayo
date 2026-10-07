"""
TAYO Profile Intelligence API Router v1
Provides endpoints for document ingestion, canonical profile querying,
and explainable quality reporting.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from ..agents.profile.manager import profile_manager
from ..database import get_db
from ..models import User
from ..schemas import ProfileQualityReportSchema, ProfileResponse
from ..security import decode_access_token

router = APIRouter(prefix="/api/v1/profile", tags=["Profile Intelligence"])
security_bearer = HTTPBearer(auto_error=False)


@router.post("/documents/upload", status_code=status.HTTP_201_CREATED)
async def upload_and_ingest_document(
    file: UploadFile = File(...),
    user_id: str | None = Query(None, description="Candidate user identifier"),
    organization_id: str | None = Query(None, description="Optional tenant organization ID"),
    auth_header: Annotated[HTTPAuthorizationCredentials | None, Depends(security_bearer)] = None,
    db: Session = Depends(get_db),
):
    """
    Ingest a candidate resume, CV, or portfolio document (PDF, DOCX, TXT).
    Executes text extraction, agentic structuring, fact grounding, quality scoring,
    and relational persistence.
    """
    target_user_id = user_id
    if not target_user_id and auth_header and auth_header.credentials:
        payload = decode_access_token(auth_header.credentials)
        if payload and "sub" in payload:
            target_user_id = payload["sub"]

    if not target_user_id:
        shashwat = db.query(User).filter(User.id == "user_shashwat_upadhyay").first()
        target_user_id = shashwat.id if shashwat else "usr_default_demo_01"

    filename = file.filename or "uploaded_document.txt"
    lower_name = filename.lower()

    allowed_exts = (".pdf", ".docx", ".doc", ".txt", ".md")
    if not any(lower_name.endswith(ext) for ext in allowed_exts):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{filename}'. Supported formats: PDF, DOCX, TXT, MD.",
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    result = await profile_manager.ingest_document(
        file_bytes=file_bytes,
        filename=filename,
        user_id=target_user_id,
        organization_id=organization_id,
        db=db,
    )

    return result


@router.get("/me", response_model=ProfileResponse)
async def get_my_profile(
    user_id: str | None = Query(None, description="Optional override user ID"),
    auth_header: Annotated[HTTPAuthorizationCredentials | None, Depends(security_bearer)] = None,
    db: Session = Depends(get_db),
):
    """
    Retrieve the profile of the currently authenticated user.
    Falls back to user_id query param or default active researcher.
    """
    target_user_id = user_id
    if not target_user_id and auth_header and auth_header.credentials:
        payload = decode_access_token(auth_header.credentials)
        if payload and "sub" in payload:
            target_user_id = payload["sub"]

    if not target_user_id:
        # Fallback to authentic researcher in db if available
        shashwat = db.query(User).filter(User.id == "user_shashwat_upadhyay").first()
        target_user_id = shashwat.id if shashwat else "usr_default_demo_01"

    profile = await profile_manager.get_profile(user_id=target_user_id, db=db)
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Profile for user '{target_user_id}' does not exist. Upload a resume document to generate one.",
        )
    return profile


@router.get("", response_model=ProfileResponse)
async def get_canonical_profile(
    user_id: str = Query("usr_default_demo_01", description="Candidate user identifier"),
    db: Session = Depends(get_db),
):
    """
    Retrieve the full canonical applicant profile including verified skills,
    portfolio projects, research domains, publications, and grounding evidence.
    """
    profile = await profile_manager.get_profile(user_id=user_id, db=db)
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Profile for user '{user_id}' does not exist. Upload a resume document to generate one.",
        )
    return profile


@router.get("/quality", response_model=ProfileQualityReportSchema)
async def get_profile_quality_report(
    user_id: str = Query("usr_default_demo_01", description="Candidate user identifier"),
    db: Session = Depends(get_db),
):
    """
    Retrieve an explainable multi-dimensional profile quality assessment
    highlighting completeness, evidence grounding, technical depth, gaps, and recommendations.
    """
    quality_report = await profile_manager.get_quality_report(user_id=user_id, db=db)
    return quality_report

