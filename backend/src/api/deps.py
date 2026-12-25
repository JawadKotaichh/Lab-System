from asyncio import gather
from fastapi import Cookie, Depends, HTTPException, Request
from beanie import PydanticObjectId
from jose import jwt, JWTError
from .tokens import JWT_SECRET, JWT_ALG
from ..models import Admin as DBAdmin
from ..models import Session as DBSession
from ..models import User as DBUser
from ..models import Visit as DBVisit
from ..settings import settings


def refuse_other_websites(request: Request) -> None:
    """Stop another website from changing data through a signed-in browser."""
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return
    origin = request.headers.get("origin")
    if origin is None:
        # Browsers name the website on every change. Other tools may not.
        trusted = request.headers.get("sec-fetch-site") != "cross-site"
    else:
        same_host = origin.partition("://")[2] == request.headers.get("host")
        trusted = same_host or origin in settings.allowed_origins
    if not trusted:
        raise HTTPException(status_code=403, detail="Request from an unknown website")


async def can_sign_in(account_id: PydanticObjectId, role: str) -> bool:
    if role == "admin":
        admin = await DBAdmin.get(account_id)
        return admin is not None and admin.is_active
    return await DBUser.find_one(DBUser.user_id == account_id) is not None


async def end_sign_ins(account_id: PydanticObjectId) -> None:
    """Make every device of this account sign in again."""
    await DBSession.find(DBSession.user_id == account_id).delete()


async def get_current_principal(access_token: str | None = Cookie(default=None)):
    if not access_token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    try:
        payload = jwt.decode(access_token, JWT_SECRET, algorithms=[JWT_ALG])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token")
        subject_id = payload["sub"]
        role = payload["role"]
        session_id = payload["sid"]
        if (
            role not in {"admin", "patient"}
            or not PydanticObjectId.is_valid(subject_id)
            or not PydanticObjectId.is_valid(session_id)
        ):
            raise HTTPException(status_code=401, detail="Invalid token")
    except (JWTError, KeyError):
        raise HTTPException(status_code=401, detail="Invalid/expired token")

    # A logout or password reset ends the session, so the token stops working at once.
    active, session = await gather(
        can_sign_in(PydanticObjectId(subject_id), role),
        DBSession.get(PydanticObjectId(session_id)),
    )
    if not active:
        raise HTTPException(status_code=401, detail="Account is not active")
    if session is None or session.revoked:
        raise HTTPException(status_code=401, detail="Session ended")
    return {"id": str(subject_id), "role": role}


def require_admin(principal: dict = Depends(get_current_principal)) -> dict:
    if principal.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return principal


def require_patient_self(
    patient_id: str,
    principal: dict = Depends(get_current_principal),
) -> dict:
    if principal.get("role") != "patient" or principal.get("id") != patient_id:
        raise HTTPException(status_code=404, detail="Patient not found")
    return principal


async def require_visit_access(
    visit_id: str,
    principal: dict = Depends(get_current_principal),
) -> DBVisit:
    if not PydanticObjectId.is_valid(visit_id):
        raise HTTPException(status_code=404, detail="Visit not found")

    visit = await DBVisit.get(PydanticObjectId(visit_id))
    if visit is None:
        raise HTTPException(status_code=404, detail="Visit not found")

    if principal.get("role") == "admin":
        return visit

    is_owner = (
        principal.get("role") == "patient"
        and str(visit.patient_id) == principal.get("id")
    )
    if not is_owner or not visit.posted:
        raise HTTPException(status_code=404, detail="Visit not found")
    return visit
