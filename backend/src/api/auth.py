from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from beanie import PydanticObjectId
from datetime import datetime, timezone
from .tokens import (
    create_access_token,
    create_refresh_token,
    hash_refresh,
    refresh_expires_at,
    set_auth_cookies,
)
from ..models import Session as DBSession
from ..models import Admin as DBAdmin
from ..models import User as DBUser
from ..models import Patient as DBPatient
from ..models import insurance_company as DBInsuranceCompany
from .deps import can_sign_in, get_current_principal
from passlib.context import CryptContext

router = APIRouter(prefix="/auth", tags=["auth"])

PROD = True

pwd_context = CryptContext(schemes=["bcrypt_sha256"], deprecated="auto")


def verify_password(password: str, password_hash: str) -> bool:
    return pwd_context.verify(password, password_hash)


async def verify_admin_or_user(username: str, password):
    user = await DBUser.find_one(DBUser.username == username.lower())

    if user:
        if not verify_password(password, user.password_hashed):
            raise HTTPException(status_code=401, detail="Invalid credentials")
        return {
            "ok": True,
            "user_id": str(user.user_id),
            "username": user.username,
            "role": "patient",
        }

    admin = await DBAdmin.find_one(DBAdmin.username == username.lower())

    if admin:
        if not verify_password(password, admin.password_hashed) or not admin.is_active:
            raise HTTPException(status_code=401, detail="Invalid credentials")
        return {
            "ok": True,
            "user_id": str(admin.id),
            "username": admin.username,
            "role": "admin",
        }

    raise HTTPException(status_code=401, detail="Invalid credentials")


@router.get("/me")
async def get_own_profile(principal: dict = Depends(get_current_principal)):
    account_id = PydanticObjectId(principal["id"])

    if principal["role"] == "admin":
        admin = await DBAdmin.get(account_id)
        if admin is None:
            raise HTTPException(status_code=404, detail="Account not found")
        return {"role": "admin", "name": admin.name, "username": admin.username}

    patient = await DBPatient.get(account_id)
    if patient is None:
        raise HTTPException(status_code=404, detail="Account not found")
    company = await DBInsuranceCompany.get(patient.insurance_company_id)
    return {
        "role": "patient",
        "name": patient.name,
        "date_of_birth": patient.DOB.strftime("%Y-%m-%d"),
        "gender": patient.gender,
        "phone_number": patient.phone_number,
        "insurance_company_name": company.insurance_company_name if company else None,
    }


@router.post("/login")
async def login(payload: dict, response: Response):
    username = payload.get("username", "").strip()
    password = payload.get("password", "").strip()

    principal = await verify_admin_or_user(username, password)
    if not principal:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    user_id = principal["user_id"]
    role = principal["role"]

    access = create_access_token(str(user_id), role)
    refresh = create_refresh_token()

    await DBSession(
        user_id=user_id,
        role=role,
        refresh_hash=hash_refresh(refresh),
        expires_at=refresh_expires_at(),
        revoked=False,
    ).insert()

    set_auth_cookies(response, access, refresh, prod=PROD)
    return {
        "ok": True,
        "user_id": principal["user_id"],
        "username": principal["username"],
        "role": role,
    }


@router.post("/refresh")
async def refresh(response: Response, refresh_token: str | None = Cookie(default=None)):
    if not refresh_token:
        raise HTTPException(status_code=401, detail="No refresh token")

    rh = hash_refresh(refresh_token)
    session = await DBSession.find_one(DBSession.refresh_hash == rh)

    if not session or session.revoked:
        raise HTTPException(status_code=401, detail="Invalid session")

    if session.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")

    if not await can_sign_in(session.user_id, session.role):
        raise HTTPException(status_code=401, detail="Account is not active")

    new_access = create_access_token(str(session.user_id), session.role)
    new_refresh = create_refresh_token()

    # save() would bring back a sign-in that was ended while this was running.
    renewed = await DBSession.find_one(
        {"_id": session.id, "revoked": False}
    ).update(
        {
            "$set": {
                "refresh_hash": hash_refresh(new_refresh),
                "expires_at": refresh_expires_at(),
            }
        }
    )
    if not renewed.matched_count:
        raise HTTPException(status_code=401, detail="Invalid session")

    set_auth_cookies(response, new_access, new_refresh, prod=PROD)
    return {"ok": True}


@router.post("/logout")
async def logout(response: Response, refresh_token: str | None = Cookie(default=None)):
    if refresh_token:
        rh = hash_refresh(refresh_token)
        session = await DBSession.find_one(DBSession.refresh_hash == rh)
        if session:
            session.revoked = True
            await session.save()

    # clear cookies
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/auth")
    return {"ok": True}
