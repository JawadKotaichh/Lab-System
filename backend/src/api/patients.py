from datetime import datetime, time
from fastapi import APIRouter, Depends, HTTPException, Path, status
from ..models import Patient as DBPatient
from ..models import insurance_company as DBInsurance_company
from ..models import Visit as DBVisit
from ..models import Invoice as DBInvoice
from ..models import Financial_transaction as DBFinancial_transaction
from ..models import User as DBUser
from ..models import lab_test_result as DBLab_test_result
from ..schemas.schema_Patient import Patient, update_patient_model
from fastapi.responses import Response
from fastapi_pagination import Page
from fastapi_pagination.ext.beanie import apaginate
from math import ceil
from typing import Any, Dict, List
from fastapi import Query
from enum import Enum
from beanie import PydanticObjectId
from .deps import end_sign_ins, require_admin
from .Invoice import move_invoices_to_insurer, refuse_if_paid
from ..passwords import hash_password
from ..search import contains
from ..sorting import sorted_page

router = APIRouter(
    prefix="/patients",
    tags=["patients"],
    dependencies=[Depends(require_admin)],
)


SORT_FIELDS = {
    "name": "name",
    "gender": "gender",
    "DOB": "DOB",
    "phone_number": "phone_number",
    "insurance_company_name": "insurance_company_id",
}


class GenderEnum(str, Enum):
    male = "Male"
    female = "Female"


@router.get("/page/{page_size}/{page_number}", response_model=Dict[str, Any])
async def get_patients_with_page_size(
    page_number: int = Path(..., ge=1),
    page_size: int = Path(..., ge=1, le=100),
    DOB: str | None = Query(None),
    name: str | None = Query(None),
    phone_number: str | None = Query(None),
    gender: GenderEnum | None = Query(None),
    insurance_company_name: str | None = Query(None),
    sort_by: str | None = Query(None),
    descending: bool = Query(False),
):
    mongo_filter: dict[str, Any] = {}
    if name:
        mongo_filter["name"] = contains(name)
    if gender:
        mongo_filter["gender"] = gender.value

    if insurance_company_name and len(insurance_company_name) > 1:
        regex = contains(insurance_company_name)
        cursor = DBInsurance_company.find({"insurance_company_name": regex})
        matches = await cursor.to_list(length=None)
        ids_as_pydanticID = [PydanticObjectId(ins.id) for ins in matches]
        mongo_filter["insurance_company_id"] = {"$in": ids_as_pydanticID}

    if phone_number:
        mongo_filter["phone_number"] = contains(phone_number)
    if DOB:
        try:
            parsed_date = datetime.strptime(DOB, "%Y-%m-%d").date()
        except ValueError:
            raise HTTPException(
                status_code=400, detail="Invalid date format. Use YYYY-MM-DD"
            )
        start_dt = datetime.combine(parsed_date, time.min)
        end_dt = datetime.combine(parsed_date, time.max)
        mongo_filter["DOB"] = {"$gte": start_dt, "$lte": end_dt}

    offset = (page_number - 1) * page_size
    total_number_of_patients = await DBPatient.find(mongo_filter).count()
    insurer_names = None
    if sort_by == "insurance_company_name":
        insurer_names = {
            str(company.id): company.insurance_company_name
            for company in await DBInsurance_company.find_all().to_list()
        }
    page_patients = await sorted_page(
        DBPatient, mongo_filter, SORT_FIELDS.get(sort_by), descending,
        offset, page_size, insurer_names,
    )

    insurance_ids = list(
        dict.fromkeys(patient.insurance_company_id for patient in page_patients)
    )
    insurance_companies = (
        await DBInsurance_company.find({"_id": {"$in": insurance_ids}}).to_list()
        if insurance_ids
        else []
    )
    insurance_names_by_id = {
        company.id: company.insurance_company_name
        for company in insurance_companies
    }

    patients: List[Dict[str, Any]] = []

    for patient in page_patients:
        insurance_name = insurance_names_by_id.get(
            patient.insurance_company_id, "Unknown"
        )
        patients.append(
            {
                "patient_id": str(patient.id),
                "name": patient.name,
                "gender": patient.gender,
                "DOB": patient.DOB,
                "phone_number": patient.phone_number,
                "insurance_company_id": str(patient.insurance_company_id),
                "insurance_company_name": insurance_name,
            }
        )
    total_pages = ceil(total_number_of_patients / page_size)
    return {
        "TotalNumberOfPatients": total_number_of_patients,
        "total_pages": total_pages,
        "patients": patients,
    }


@router.get("/{patient_id}/get_insurance_company_rate")
async def get_patient_insurance_company_rate(patient_id: str):
    if not PydanticObjectId.is_valid(patient_id):
        raise HTTPException(400, "Invalid patient ID")
    db_patient = await DBPatient.get(PydanticObjectId(patient_id))

    if not db_patient:
        raise HTTPException(404, f"Patient {patient_id} not found")

    db_insurance_company = await DBInsurance_company.find_one(
        DBInsurance_company.id == db_patient.insurance_company_id
    )
    if not db_insurance_company:
        raise HTTPException(
            404, f"Insurance with id: {db_patient.insurance_company_id} not found"
        )
    return db_insurance_company.rate


@router.get("/all", response_model=List[Dict[str, Any]])
async def getAllPatients(
    limit: int = Query(default=100, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> List[Dict[str, Any]]:
    cursor = DBPatient.find().sort("_id").skip(offset).limit(limit)
    patients: List[Dict[str, Any]] = []
    async for patient in cursor:
        patients.append(
            {
                "patient_id": str(patient.id),
                "name": patient.name,
                "gender": patient.gender,
                "DOB": patient.DOB,
                "phone_number": patient.phone_number,
                "insurance_company_id": str(patient.insurance_company_id),
            }
        )
    return patients


@router.post(
    "/",
    response_model=DBPatient,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new Patient",
)
async def create_patient(data: Patient):
    db_patient = DBPatient(
        name=data.name,
        gender=data.gender,
        DOB=data.DOB,
        phone_number=data.phone_number,
        insurance_company_id=PydanticObjectId(data.insurance_company_id),
    )
    new_patient = await db_patient.insert()
    if not new_patient:
        raise HTTPException(status_code=404, detail="Patient was not created")
    dob_password = new_patient.DOB.strftime("%d%m%Y")
    db_user = DBUser(
        user_id=new_patient.id,
        username=new_patient.phone_number,
        password_hashed=await hash_password(dob_password),
    )
    new_user = await db_user.insert()
    if not new_user:
        raise HTTPException(
            status_code=404,
            detail=f"User was not created for patient {new_patient.id}",
        )

    return new_patient


@router.get("/{patient_id}", response_model=Patient)
async def get_patient(patient_id: str):
    if not PydanticObjectId.is_valid(patient_id):
        raise HTTPException(400, "Invalid patient ID")
    db_patient = await DBPatient.get(PydanticObjectId(patient_id))

    if not db_patient:
        raise HTTPException(404, f"Patient {patient_id} not found")

    patient = Patient(
        patient_id=str(db_patient.id),
        name=db_patient.name,
        gender=db_patient.gender,
        DOB=db_patient.DOB,
        phone_number=db_patient.phone_number,
        insurance_company_id=str(db_patient.insurance_company_id),
    )
    return patient


@router.get("/", response_model=Page[DBPatient])
async def get_all_patients():
    all_items = DBPatient.find()
    return await apaginate(all_items)


@router.put("/{patient_id}", response_model=DBPatient)
async def update_patient(patient_id: str, update_data: update_patient_model):
    if not PydanticObjectId.is_valid(patient_id):
        raise HTTPException(400, "Invalid patient ID")

    existing_patient = await DBPatient.find_one(
        DBPatient.id == PydanticObjectId(patient_id)
    )
    if existing_patient is None:
        raise HTTPException(404, f"Patient {patient_id} not found")

    if update_data.name is not None:
        existing_patient.name = update_data.name
    if update_data.DOB is not None:
        existing_patient.DOB = update_data.DOB
    if update_data.gender is not None:
        existing_patient.gender = update_data.gender
    if update_data.phone_number is not None:
        existing_patient.phone_number = update_data.phone_number
    if update_data.insurance_company_id is not None:
        if not PydanticObjectId.is_valid(update_data.insurance_company_id):
            raise HTTPException(400, "Invalid insurance_company ID")

        new_ins_oid = PydanticObjectId(update_data.insurance_company_id)
        if existing_patient.insurance_company_id != new_ins_oid:
            new_insurer = await DBInsurance_company.get(new_ins_oid)
            if new_insurer is None:
                raise HTTPException(404, "Insurance company not found")
            await move_invoices_to_insurer(existing_patient, new_insurer)
            existing_patient.insurance_company_id = new_ins_oid

    await existing_patient.replace()

    return existing_patient


@router.delete("/{patient_id}", response_class=Response)
async def delete_patient(patient_id: str):
    if not PydanticObjectId.is_valid(patient_id):
        raise HTTPException(400, "Invalid patient ID")

    pid = PydanticObjectId(patient_id)
    user_to_be_deleted = await DBUser.find_one(
        DBUser.user_id == PydanticObjectId(patient_id)
    )
    patient_to_be_deleted = await DBPatient.find_one(
        DBPatient.id == PydanticObjectId(patient_id)
    )
    if patient_to_be_deleted is None:
        raise HTTPException(404, f"Patient {patient_id} not found")

    visit_docs = await DBVisit.find(DBVisit.patient_id == pid).to_list()
    visit_ids = [v.id for v in visit_docs]
    await refuse_if_paid(
        visit_ids,
        "This patient has a paid amount, so they cannot be deleted. Set the paid amount of their visits to 0 first.",
    )

    if user_to_be_deleted is not None:
        await user_to_be_deleted.delete()
    await end_sign_ins(pid)

    if visit_ids:
        await DBLab_test_result.find({"visit_id": {"$in": visit_ids}}).delete()
        await DBInvoice.find({"visit_id": {"$in": visit_ids}}).delete()
        await DBFinancial_transaction.find({"visit_id": {"$in": visit_ids}}).delete()
        await DBVisit.find({"patient_id": pid}).delete()

    await patient_to_be_deleted.delete()

    return Response(status_code=status.HTTP_204_NO_CONTENT)
