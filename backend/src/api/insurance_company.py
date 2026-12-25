from fastapi import APIRouter, Depends, HTTPException, Path, status
from ..models import insurance_company as DBInsurance_company
from ..models import Invoice as DBInvoice, Patient as DBPatient
from ..schemas.schema_Insurance_Company import (
    Insurance_company,
    update_insurance_company,
)
from fastapi.responses import Response
from fastapi_pagination import Page
from fastapi_pagination.ext.beanie import apaginate
from typing import Any, Dict, List
from math import ceil
from fastapi import Query
from beanie import PydanticObjectId
from .deps import require_admin
from ..search import contains, equals_number
from ..sorting import sorted_page

router = APIRouter(
    prefix="/insurance_company",
    tags=["insurance_company"],
    dependencies=[Depends(require_admin)],
)


SORT_FIELDS = {"insurance_company_name", "rate", "currency"}


@router.get("/page/{page_size}/{page_number}", response_model=Dict[str, Any])
async def get_insurance_company_with_page_size(
    page_number: int = Path(..., ge=1),
    page_size: int = Path(..., ge=1, le=100),
    insurance_company_name: str | None = Query(None),
    rate: float | None = Query(None),
    sort_by: str | None = Query(None),
    descending: bool = Query(False),
):
    offset = (page_number - 1) * page_size
    mongo_filter: dict[str, Any] = {}
    if insurance_company_name:
        mongo_filter["insurance_company_name"] = contains(insurance_company_name)

    if rate is not None:
        mongo_filter["rate"] = equals_number(rate)

    total_number_of_insurance_companies = await DBInsurance_company.find(
        mongo_filter
    ).count()
    page_companies = await sorted_page(
        DBInsurance_company, mongo_filter, sort_by if sort_by in SORT_FIELDS else None,
        descending, offset, page_size,
    )
    insurance_companies: List[Dict[str, Any]] = []
    for insurance_company in page_companies:
        insurance_companies.append(
            {
                "insurance_company_id": str(insurance_company.id),
                "insurance_company_name": insurance_company.insurance_company_name,
                "rate": insurance_company.rate,
                "currency": insurance_company.currency,
            }
        )

    total_pages = ceil(total_number_of_insurance_companies / page_size)
    result = {
        "TotalNumberOfInsuranceCompanies": total_number_of_insurance_companies,
        "total_pages": total_pages,
        "insurance_companies": insurance_companies,
    }
    return result


@router.get("/get_currencies", response_model=List[str])
async def get_currencies(
    limit: int = Query(default=100, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> List[str]:
    currencies = await DBInsurance_company.get_motor_collection().distinct("currency")
    sorted_currencies = sorted(currency for currency in currencies if currency)
    return sorted_currencies[offset : offset + limit]


@router.get("/all", response_model=List[Dict[str, Any]])
async def getAllInsuranceCompany(
    limit: int = Query(default=100, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> List[Dict[str, Any]]:
    cursor = DBInsurance_company.find().sort("_id").skip(offset).limit(limit)
    all_insurance_companies: List[Dict[str, Any]] = []
    async for insurance_company in cursor:
        all_insurance_companies.append(
            {
                "insurance_company_id": str(insurance_company.id),
                "insurance_company_name": insurance_company.insurance_company_name,
                "rate": insurance_company.rate,
                "currency": insurance_company.currency,
            }
        )
    return all_insurance_companies


@router.post(
    "/",
    response_model=DBInsurance_company,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new insurance_company",
)
async def create_insurance_company(data: Insurance_company):
    db_insurance_company = DBInsurance_company(
        insurance_company_name=data.insurance_company_name,
        rate=data.rate,
        currency=data.currency,
    )
    new_insurance_company = await db_insurance_company.insert()
    if not new_insurance_company:
        raise HTTPException(status_code=404, detail="insurance_company was not created")
    return new_insurance_company


@router.get("/{insurance_company_id}", response_model=Dict[str, Any])
async def get_insurance_company(insurance_company_id: str):
    if not PydanticObjectId.is_valid(insurance_company_id):
        raise HTTPException(400, "Invalid insurance_company ID")
    insurance_company = await DBInsurance_company.get(
        PydanticObjectId(insurance_company_id)
    )

    if not insurance_company:
        raise HTTPException(404, f"Insurance_company {insurance_company_id} not found")

    output: Dict[str, Any] = {}
    output["insurance_company_id"] = str(insurance_company.id)
    output["insurance_company_name"] = insurance_company.insurance_company_name
    output["rate"] = insurance_company.rate
    output["currency"] = insurance_company.currency
    return output


@router.get("/", response_model=Page[DBInsurance_company])
async def get_all_insurance_companies():
    all_items = DBInsurance_company.find()
    return await apaginate(all_items)


@router.put("/{insurance_company_id}", response_model=DBInsurance_company)
async def update_Insurance_company(
    insurance_company_id: str, update_data: update_insurance_company
):
    if not PydanticObjectId.is_valid(insurance_company_id):
        raise HTTPException(400, "Invalid insurance_company ID")

    existing_insurance_company = await DBInsurance_company.find_one(
        DBInsurance_company.id == PydanticObjectId(insurance_company_id)
    )
    if existing_insurance_company is None:
        raise HTTPException(404, f"insurance_company {insurance_company_id} not found")

    if update_data.insurance_company_name is not None:
        existing_insurance_company.insurance_company_name = (
            update_data.insurance_company_name
        )
    if update_data.rate is not None:
        existing_insurance_company.rate = update_data.rate
    if update_data.currency is not None:
        existing_insurance_company.currency = update_data.currency

    await existing_insurance_company.replace()

    return existing_insurance_company


@router.delete("/{insurance_company_id}", response_class=Response)
async def delete_insurance_company(insurance_company_id: str):
    if not PydanticObjectId.is_valid(insurance_company_id):
        raise HTTPException(400, "Invalid insurance_company ID")
    insurance_company_to_be_deleted = await DBInsurance_company.find_one(
        DBInsurance_company.id == PydanticObjectId(insurance_company_id)
    )
    if insurance_company_to_be_deleted is None:
        raise HTTPException(404, f"insurance_company {insurance_company_id} not found")
    insurer_id = insurance_company_to_be_deleted.id
    has_invoices = await DBInvoice.find_one({"insurance_company_id": {"$in": [insurer_id, str(insurer_id)]}})
    if has_invoices or await DBPatient.find_one({"insurance_company_id": insurer_id}):
        raise HTTPException(409, "This insurance company is linked to invoices or patients")
    await insurance_company_to_be_deleted.delete()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
