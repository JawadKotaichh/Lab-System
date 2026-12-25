from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException

from ..models import Patient as DBPatient
from ..models import User as DBUser
from ..passwords import hash_password
from ..schemas.schema_users import Account
from .deps import end_sign_ins, require_admin

router = APIRouter(
    prefix="/users",
    tags=["users"],
    dependencies=[Depends(require_admin)],
)


@router.post(
    "/reset_password/{user_id}",
    response_model=Account,
    summary="reset_password",
)
async def reset_password(user_id: str):
    if not PydanticObjectId.is_valid(user_id):
        raise HTTPException(status_code=400, detail=f"Invalid user ID: {user_id}")
    pid = PydanticObjectId(user_id)

    db_patient = await DBPatient.find_one(DBPatient.id == pid)
    if not db_patient:
        raise HTTPException(
            status_code=400, detail=f"Patient with id: {user_id} was not found"
        )
    existing = await DBUser.find_one(DBUser.user_id == pid)
    dob_password = db_patient.DOB.strftime("%d%m%Y")

    if existing:
        existing.username = db_patient.phone_number
        existing.password_hashed = await hash_password(dob_password)
        await existing.replace()
        await end_sign_ins(pid)
        return existing

    db_user = DBUser(
        user_id=PydanticObjectId(user_id),
        username=db_patient.phone_number,
        password_hashed=await hash_password(dob_password),
    )
    new_user = await db_user.insert()
    if not new_user:
        raise HTTPException(status_code=500, detail="User was not created")
    return new_user
