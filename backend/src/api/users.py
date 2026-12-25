from fastapi import APIRouter, Depends, HTTPException, Query, status
from ..models import User as DBUser

# from ..models import Admin as DBAdmin
from ..schemas.schema_users import (
    # LoginResponse,
    User,
    # login_data,
    update_user,
)
from ..models import Patient as DBPatient
from fastapi.responses import Response
from typing import Any, Dict, List

# from math import ceil
# from fastapi import Query
from beanie import PydanticObjectId
from passlib.context import CryptContext
from .deps import end_sign_ins, require_admin


router = APIRouter(
    prefix="/users",
    tags=["users"],
    dependencies=[Depends(require_admin)],
)

pwd_context = CryptContext(schemes=["bcrypt_sha256"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return pwd_context.verify(password, password_hash)


# @router.get("/page/{page_size}/{page_number}", response_model=Dict[str, Any])
# async def get_users_with_page_size(
#     page_number: int,
#     page_size: int,
#     username: str | None = Query(None),
# ):
#     offset = (page_number - 1) * page_size
#     mongo_filter: dict[str, Any] = {}
#     if username:
#         mongo_filter["username"] = {
#             "$regex": username,
#             "$options": "i",
#         }

#     total_number_of_users = await DBUser.find(mongo_filter).count()
#     cursor = DBUser.find(mongo_filter).skip(offset).limit(page_size)
#     users: List[Dict[str, Any]] = []
#     async for user in cursor:
#         users.append(
#             {
#                 "role": "patient",
#                 "username": user.username,
#             }
#         )

#     total_pages = ceil(total_number_of_users / page_size)
#     result = {
#         "TotalNumberOfUsers": total_number_of_users,
#         "total_pages": total_pages,
#         "users": users,
#     }
#     return result


@router.get("/all", response_model=List[Dict[str, Any]])
async def getAllUsers(
    limit: int = Query(default=100, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> List[Dict[str, Any]]:
    cursor = DBUser.find().sort("_id").skip(offset).limit(limit)
    all_users: List[Dict[str, Any]] = []
    async for user in cursor:
        all_users.append(
            {
                "role": "patient",
                "username": user.username,
            }
        )
    return all_users


@router.post(
    "/create_user/{user_id}",
    response_model=DBUser,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new user",
)
async def create_user(data: User):
    if not PydanticObjectId.is_valid(data.user_id):
        raise HTTPException(status_code=400, detail="Invalid user ID")
    pid = PydanticObjectId(data.user_id)
    hashed_password = hash_password(data.password)
    existing = await DBUser.find_one(DBUser.user_id == pid)
    if existing:
        existing.username = data.username.lower()
        existing.password_hashed = hashed_password
        await existing.replace()
        await end_sign_ins(pid)
        return existing

    db_user = DBUser(
        user_id=PydanticObjectId(data.user_id),
        username=data.username.lower(),
        password_hashed=hashed_password,
    )
    new_user = await db_user.insert()
    if not new_user:
        raise HTTPException(status_code=500, detail="User was not created")
    return new_user


@router.post(
    "/reset_password/{user_id}",
    response_model=DBUser,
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
        existing.password_hashed = hash_password(dob_password)
        await existing.replace()
        await end_sign_ins(pid)
        return existing

    db_user = DBUser(
        user_id=PydanticObjectId(user_id),
        username=db_patient.phone_number,
        password_hashed=hash_password(dob_password),
    )
    new_user = await db_user.insert()
    if not new_user:
        raise HTTPException(status_code=500, detail="User was not created")
    return new_user


@router.get("/{user_id}", response_model=Dict[str, Any])
async def get_user(user_id: str):
    if not PydanticObjectId.is_valid(user_id):
        raise HTTPException(400, "Invalid user ID")
    user = await DBUser.get(PydanticObjectId(user_id))

    if not user:
        raise HTTPException(404, f"user {user_id} not found")

    output: Dict[str, Any] = {}
    output["user_id"] = user_id
    output["username"] = user.username.lower()
    return output


@router.put("/{user_id}", response_model=DBUser)
async def update_the_user(user_id: str, update_data: update_user):
    if not PydanticObjectId.is_valid(user_id):
        raise HTTPException(400, "Invalid user ID")

    existing_user = await DBUser.find_one(DBUser.id == PydanticObjectId(user_id))
    if existing_user is None:
        raise HTTPException(404, f"user {user_id} not found")

    if update_data.username is not None:
        existing_user.username = update_data.username.lower()
    if update_data.password is not None:
        hashed_password = hash_password(password=update_data.password)
        existing_user.password_hashed = hashed_password

    await existing_user.replace()
    if update_data.password is not None:
        await end_sign_ins(existing_user.user_id)

    return existing_user


@router.delete("/{user_id}", response_class=Response)
async def delete_user(user_id: str):
    if not PydanticObjectId.is_valid(user_id):
        raise HTTPException(400, "Invalid user ID")
    user_to_be_deleted = await DBUser.find_one(DBUser.id == PydanticObjectId(user_id))
    if user_to_be_deleted is None:
        raise HTTPException(404, f"user {user_id} not found")
    await user_to_be_deleted.delete()
    await end_sign_ins(user_to_be_deleted.user_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
