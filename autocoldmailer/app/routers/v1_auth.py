"""
TAYO Authentication & Multi-Tenant Access Router
Provides endpoints for user registration, cryptographic login (PBKDF2),
JWT session token verification, and tenant isolation enforcement.
Master Engineering Directive V7.0
"""

import logging
import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from ..access import create_personal_organization
from ..database import get_db
from ..models import Membership, Organization, RefreshToken, User
from ..schemas import (
    AuthTokenResponse,
    LoginRequest,
    LogoutRequest,
    RefreshTokenRequest,
    UserCreate,
    UserResponse,
)
from ..security import (
    DEFAULT_ACCESS_TOKEN_EXPIRE_MINUTES,
    DEFAULT_REFRESH_TOKEN_EXPIRE_DAYS,
    create_access_token,
    decode_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)

logger = logging.getLogger("tayo.routers.auth")

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication & Identity"])
security_bearer = HTTPBearer(auto_error=False)


def _issue_token_pair(user: User, org_id: str | None, db: Session, family_id: str | None = None) -> AuthTokenResponse:
    """Issues a short-lived access token and rotating refresh token with family replay protection."""
    access_token = create_access_token(
        {
            "sub": user.id,
            "email": user.email,
            "org_id": org_id,
        },
        expires_delta=timedelta(minutes=DEFAULT_ACCESS_TOKEN_EXPIRE_MINUTES),
    )

    raw_refresh = generate_refresh_token()
    token_hash = hash_refresh_token(raw_refresh)
    fam_id = family_id or str(uuid.uuid4())
    expires_at = datetime.now(UTC) + timedelta(days=DEFAULT_REFRESH_TOKEN_EXPIRE_DAYS)

    refresh_record = RefreshToken(
        user_id=user.id,
        token_hash=token_hash,
        family_id=fam_id,
        is_revoked=False,
        expires_at=expires_at,
    )
    db.add(refresh_record)
    db.commit()

    return AuthTokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
        token_type="bearer",
        expires_in=DEFAULT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.model_validate(user),
        organization_id=org_id,
    )


# ==============================================================================
# AUTHENTICATION DEPENDENCIES
# ==============================================================================

def get_current_user(
    auth_header: Annotated[HTTPAuthorizationCredentials | None, Depends(security_bearer)],
    db: Session = Depends(get_db),
) -> User:
    """
    Extracts and validates JWT Bearer token, loading the active User.
    Raises HTTP 401 if missing, invalid, or expired.
    """
    if not auth_header or not auth_header.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or malformed Authorization header.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(auth_header.credentials)
    if not payload or "sub" not in payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload["sub"]
    user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account inactive or not found.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


def require_admin(
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    """
    Allows operator accounts only (users.role == 'ADMIN').
    Protects figures that cover every user and actions that start service-wide work.
    No API route grants this role: the operator sets it in the database.
    """
    if (current_user.role or "").upper() != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Operator access required.",
        )
    return current_user


def get_tenant_context(
    current_user: Annotated[User, Depends(get_current_user)],
    x_organization_id: Annotated[str | None, Header()] = None,
    db: Session = Depends(get_db),
) -> Organization:
    """
    Validates tenant organization isolation boundary.
    Ensures current user is a valid member of the requested tenant organization.
    If no X-Organization-ID header is supplied, defaults to the user's primary membership.
    Raises HTTP 403 if the user attempts cross-tenant unauthorized access.
    """
    target_org_id = x_organization_id

    if not target_org_id:
        primary_membership = db.query(Membership).filter(Membership.user_id == current_user.id).first()
        if not primary_membership:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User does not belong to any tenant organization.",
            )
        return primary_membership.organization

    # Enforce strict tenant boundary
    membership = (
        db.query(Membership)
        .filter(Membership.user_id == current_user.id, Membership.organization_id == target_org_id)
        .first()
    )
    if not membership:
        logger.warning(
            f"Cross-tenant access violation: user {current_user.id} requested unauthorized org {target_org_id}"
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cross-tenant access denied: You are not a member of the requested organization.",
        )

    org = db.query(Organization).filter(Organization.id == target_org_id).first()
    if not org:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Target organization not found.",
        )

    return org


# ==============================================================================
# AUTHENTICATION ENDPOINTS
# ==============================================================================

@router.post("/signup", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def signup(
    payload: UserCreate,
    db: Session = Depends(get_db),
):
    """
    Registers a new user account with salted PBKDF2 password hashing.
    Automatically assigns or creates default individual tenant organization.
    """
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    hashed_pw = hash_password(payload.password) if payload.password else None

    new_user = User(
        email=payload.email,
        full_name=payload.full_name,
        hashed_password=hashed_pw,
        role="MEMBER",
        is_active=True,
        is_verified=False,
    )
    db.add(new_user)
    db.flush()

    # Create the user's own workspace (their tenant organization)
    default_org = create_personal_organization(db, new_user)
    db.commit()
    db.refresh(new_user)

    # Issue rotating token pair (access + refresh)
    return _issue_token_pair(user=new_user, org_id=default_org.id, db=db)


@router.post("/login", response_model=AuthTokenResponse)
def login(
    payload: LoginRequest,
    db: Session = Depends(get_db),
):
    """
    Authenticates user credentials using constant-time PBKDF2 comparison.
    Returns session access token and secure rotating refresh token.
    """
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not user.hashed_password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated.",
        )

    # Determine primary tenant
    primary_membership = db.query(Membership).filter(Membership.user_id == user.id).first()
    org_id = primary_membership.organization_id if primary_membership else None

    return _issue_token_pair(user=user, org_id=org_id, db=db)


@router.post("/refresh", response_model=AuthTokenResponse)
def refresh_session_token(
    payload: RefreshTokenRequest,
    db: Session = Depends(get_db),
):
    """
    Exchanges an active refresh token for a newly rotated access + refresh token pair.
    Implements token family revocation for automated replay attack protection.
    """
    token_hash = hash_refresh_token(payload.refresh_token)
    record = db.query(RefreshToken).filter(RefreshToken.token_hash == token_hash).first()

    if not record:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or unrecognized refresh token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Replay protection: if a revoked token is reused, revoke the entire family immediately!
    if record.is_revoked:
        logger.warning(
            f"[SECURITY ALERT] Replay attempt detected on revoked refresh token family '{record.family_id}'. "
            f"Revoking all active tokens in family for user '{record.user_id}'."
        )
        db.query(RefreshToken).filter(RefreshToken.family_id == record.family_id).update({"is_revoked": True})
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Revoked refresh token reused. Session terminated for security.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Check expiration
    now = datetime.now(UTC)
    record_expires = record.expires_at if record.expires_at.tzinfo else record.expires_at.replace(tzinfo=UTC)
    if record_expires < now:
        record.is_revoked = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token expired. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.query(User).filter(User.id == record.user_id, User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account inactive or not found.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Invalidate the consumed refresh token (one-time use)
    record.is_revoked = True
    db.commit()

    # Determine primary tenant
    primary_membership = db.query(Membership).filter(Membership.user_id == user.id).first()
    org_id = primary_membership.organization_id if primary_membership else None

    # Issue new rotated pair maintaining the same family_id
    return _issue_token_pair(user=user, org_id=org_id, db=db, family_id=record.family_id)


@router.post("/logout", status_code=status.HTTP_200_OK)
def logout(
    payload: LogoutRequest | None = None,
    auth_header: Annotated[HTTPAuthorizationCredentials | None, Depends(security_bearer)] = None,
    db: Session = Depends(get_db),
):
    """
    Invalidates session by revoking the supplied refresh token and associated token family.
    """
    revoked_count = 0
    if payload and payload.refresh_token:
        token_hash = hash_refresh_token(payload.refresh_token)
        record = db.query(RefreshToken).filter(RefreshToken.token_hash == token_hash).first()
        if record:
            db.query(RefreshToken).filter(RefreshToken.family_id == record.family_id).update({"is_revoked": True})
            db.commit()
            revoked_count += 1
    elif auth_header and auth_header.credentials:
        token_info = decode_access_token(auth_header.credentials)
        if token_info and "sub" in token_info:
            db.query(RefreshToken).filter(RefreshToken.user_id == token_info["sub"]).update({"is_revoked": True})
            db.commit()
            revoked_count += 1

    return {"status": "logged_out", "detail": "Session successfully terminated.", "revoked_tokens": revoked_count}


@router.get("/me", response_model=UserResponse)
def get_current_user_profile(
    current_user: Annotated[User, Depends(get_current_user)],
):
    """Returns the authenticated user's identity details."""
    return UserResponse.model_validate(current_user)
