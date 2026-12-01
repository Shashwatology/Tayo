"""
TAYO Profile Intelligence API Router v1
Provides endpoints for document ingestion, canonical profile querying,
and explainable quality reporting.

Every route needs a valid session token and works on the caller's own profile
only: a user id or organization id sent in the query is not read.
"""

import os
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from ..access import primary_organization_id
from ..agents.profile.manager import profile_manager
from ..database import get_db
from ..models import User
from ..rate_limit import AI_REQUESTS, paid_call_limiter
from ..schemas import ProfileQualityReportSchema, ProfileResponse
from .v1_auth import get_current_user

router = APIRouter(
    prefix="/api/v1/profile",
    tags=["Profile Intelligence"],
    dependencies=[Depends(get_current_user)],
)

DEFAULT_MAX_UPLOAD_BYTES = 5 * 1024 * 1024


def _max_upload_bytes() -> int:
    """Largest document accepted, in bytes (MAX_UPLOAD_BYTES, 5 MB unless set)."""
    try:
        value = int(os.getenv("MAX_UPLOAD_BYTES", "").strip() or DEFAULT_MAX_UPLOAD_BYTES)
    except ValueError:
        return DEFAULT_MAX_UPLOAD_BYTES
    return value if value > 0 else DEFAULT_MAX_UPLOAD_BYTES


@router.post("/documents/upload", status_code=status.HTTP_201_CREATED)
async def upload_and_ingest_document(
    current_user: Annotated[User, Depends(get_current_user)],
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """
    Ingest the caller's resume, CV, or portfolio document (PDF, DOCX, TXT).
    Executes text extraction, agentic structuring, fact grounding, quality scoring,
    and relational persistence.
    """
    target_user_id = str(current_user.id)
    organization_id = primary_organization_id(db, current_user)

    filename = file.filename or "uploaded_document.txt"
    lower_name = filename.lower()

    allowed_exts = (".pdf", ".docx", ".doc", ".txt", ".md")
    if not any(lower_name.endswith(ext) for ext in allowed_exts):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{filename}'. Supported formats: PDF, DOCX, TXT, MD.",
        )

    max_bytes = _max_upload_bytes()
    file_bytes = await file.read(max_bytes + 1)
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(file_bytes) > max_bytes:
        raise HTTPException(
            status_code=413,  # Content Too Large
            detail=f"Uploaded file is too large. The limit is {max_bytes // (1024 * 1024) or 1} MB.",
        )

    # Reading a document calls a language model: count it against the caller's allowance.
    paid_call_limiter.enforce(db, current_user, AI_REQUESTS, "profile_document_upload")

    result = await profile_manager.ingest_document(
        file_bytes=file_bytes,
        filename=filename,
        user_id=target_user_id,
        organization_id=organization_id,
        db=db,
    )

    return result


async def _own_profile(current_user: User, db: Session):
    user_id = str(current_user.id)
    profile = await profile_manager.get_profile(user_id=user_id, db=db)
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Profile for user '{user_id}' does not exist. Upload a resume document to generate one.",
        )
    return profile


@router.get("/me", response_model=ProfileResponse)
async def get_my_profile(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
):
    """
    Retrieve the profile of the currently authenticated user.
    """
    return await _own_profile(current_user, db)


@router.get("", response_model=ProfileResponse)
async def get_canonical_profile(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
):
    """
    Retrieve the caller's full canonical applicant profile including verified skills,
    portfolio projects, research domains, publications, and grounding evidence.
    """
    return await _own_profile(current_user, db)


@router.get("/quality", response_model=ProfileQualityReportSchema)
async def get_profile_quality_report(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
):
    """
    Retrieve an explainable multi-dimensional quality assessment of the caller's profile
    highlighting completeness, evidence grounding, technical depth, gaps, and recommendations.
    """
    quality_report = await profile_manager.get_quality_report(user_id=str(current_user.id), db=db)
    return quality_report

