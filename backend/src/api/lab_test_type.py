from ..catalog_read import expand_tests
import re
from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException, Path, status, Query
from ..models import lab_test_type as DBLab_test_type
from ..models import lab_test_type_entry as DBLab_test_type_entry
from ..models import lab_test_category as DBlab_test_category
from ..models import lab_panel as DBLab_panel
from ..models import lab_test_result as DBLab_test_result
from ..schemas.schema_Lab_Test_Type import (
    Lab_test_type,
    Lab_test_type_entry,
    create_Lab_test_type_model,
    update_Lab_test_type_model,
)
from fastapi.responses import Response
from fastapi_pagination import Page
from fastapi_pagination.ext.beanie import apaginate
from math import ceil
from typing import Any, Dict, List
from ..models import Result_suggestions as DBResult_suggestions
from .deps import require_admin
from ..search import contains, equals_number
from ..sorting import sorted_page


router = APIRouter(
    prefix="/lab_test_type",
    tags=["lab_test_type"],
    dependencies=[Depends(require_admin)],
)


SORT_FIELDS = {
    "name": "name",
    "nssf_id": "nssf_id",
    "unit": "unit",
    "price": "price",
    "lab_test_category_name": "lab_test_category_id",
}


async def validate_lab_test_category_id(category_id: str) -> PydanticObjectId:
    if not PydanticObjectId.is_valid(str(category_id)):
        raise HTTPException(400, "Invalid lab_test_category ID")
    category_oid = PydanticObjectId(str(category_id))
    db_category = await DBlab_test_category.find_one(
        DBlab_test_category.id == category_oid
    )
    if db_category is None:
        raise HTTPException(400, "Invalid lab_test_category ID")
    return category_oid


@router.get("/page/{page_size}/{page_number}", response_model=Dict[str, Any])
async def get_Lab_test_type_with_page_size(
    page_number: int = Path(..., ge=1),
    page_size: int = Path(..., ge=1, le=100),
    name: str | None = Query(None),
    price: float | None = Query(None),
    unit: str | None = Query(None),
    nssf_id: int | None = Query(None),
    lab_test_category_name: str | None = Query(None),
    lab_test_category_id: str | None = Query(None),
    sort_by: str | None = Query(None),
    descending: bool = Query(False),
):
    offset = (page_number - 1) * page_size
    mongo_filter: dict[str, Any] = {}
    if name:
        mongo_filter["name"] = {"$regex": re.escape(name), "$options": "i"}
    if unit:
        mongo_filter["unit"] = {"$regex": re.escape(unit), "$options": "i"}
    if price is not None:
        mongo_filter["price"] = equals_number(price)
    if nssf_id:
        expr = {
            "$expr": {
                "$regexMatch": {
                    "input": {"$toString": "$nssf_id"},
                    "regex": str(nssf_id),
                }
            }
        }
        mongo_filter = {"$and": [mongo_filter, expr]}

    if lab_test_category_id:
        if not PydanticObjectId.is_valid(lab_test_category_id):
            raise HTTPException(400, "Invalid lab_test_category_id")
        mongo_filter["lab_test_category_id"] = {
            "$in": [
                PydanticObjectId(lab_test_category_id),
                lab_test_category_id,
            ]
        }
    elif lab_test_category_name:
        category_filter = {
            "lab_test_category_name": contains(lab_test_category_name)
        }
        category_ids: list[PydanticObjectId] = []
        async for category in DBlab_test_category.find(category_filter):
            category_ids.append(category.id)
        id_candidates: list[Any] = []
        for category_id in category_ids:
            id_candidates.extend([category_id, str(category_id)])
        mongo_filter["lab_test_category_id"] = {"$in": id_candidates}

    total_number_of_lab_test_type = await DBLab_test_type.find(mongo_filter).count()
    category_names = None
    if sort_by == "lab_test_category_name":
        category_names = {
            str(category.id): category.lab_test_category_name
            for category in await DBlab_test_category.find_all().to_list()
        }
    page_tests = await sorted_page(
        DBLab_test_type, mongo_filter, SORT_FIELDS.get(sort_by), descending,
        offset, page_size, category_names,
    )
    lab_tests = await expand_tests(page_tests, DBlab_test_category)

    total_pages = ceil(total_number_of_lab_test_type / page_size)
    result = {
        "TotalNumberOfTests": total_number_of_lab_test_type,
        "total_pages": total_pages,
        "lab_tests": lab_tests,
    }
    return result


@router.get("/all", response_model=List[Lab_test_type])
async def getAllTestTypes(
    limit: int = Query(default=100, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> List[Lab_test_type]:
    cursor = DBLab_test_type.find().sort("_id").skip(offset).limit(limit)
    lab_tests = await expand_tests(await cursor.to_list(), DBlab_test_category)

    return lab_tests


@router.get("/{lab_test_type_id}", response_model=Lab_test_type_entry)
async def getLabTestType(lab_test_type_id: str):
    db_lab_test = await DBLab_test_type_entry.get(PydanticObjectId(lab_test_type_id))
    if not db_lab_test:
        raise HTTPException(status_code=404, detail="Lab Test Type not found")
    db_category = await DBlab_test_category.find_one(
        DBlab_test_category.id == db_lab_test.lab_test_category_id
    )
    if db_category is None:
        raise HTTPException(
            status_code=404,
            detail=f"Lab Test Type {db_lab_test.lab_test_category_id} not found",
        )
    lab_test = Lab_test_type_entry(
        lab_test_category_name=db_category.lab_test_category_name,
        unit=db_lab_test.unit,
        nssf_id=db_lab_test.nssf_id,
        lab_test_category_id=str(db_lab_test.lab_test_category_id),
        name=db_lab_test.name,
        price=db_lab_test.price,
        normal_value_list=db_lab_test.normal_value_list,
        arabic_name=db_lab_test.arabic_name,
        search_words=db_lab_test.search_words,
        show_on_home_page=db_lab_test.show_on_home_page,
        pdf_order=db_lab_test.pdf_order,
    )
    return lab_test


@router.post(
    "/",
    response_model=DBLab_test_type,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new lab test type",
)
async def create_lab_test_type(data: create_Lab_test_type_model):
    category_oid = await validate_lab_test_category_id(data.lab_test_category_id)
    db_Lab_test_type = DBLab_test_type_entry(
        nssf_id=data.nssf_id,
        lab_test_category_id=category_oid,
        name=data.name,
        unit=data.unit,
        price=data.price,
        normal_value_list=data.normal_value_list,
        arabic_name=data.arabic_name,
        search_words=data.search_words,
        show_on_home_page=data.show_on_home_page,
        pdf_order=data.pdf_order,
    )
    new_Lab_test_type = await db_Lab_test_type.insert()
    return new_Lab_test_type


@router.get("/", response_model=Page[DBLab_test_type])
async def get_all_lab_test_type():
    all_items = DBLab_test_type.find()
    return await apaginate(all_items)


@router.put("/{lab_test_type_id}", response_model=DBLab_test_type)
async def update_lab_test_type(
    lab_test_type_id: str, update_data: update_Lab_test_type_model
):
    if not PydanticObjectId.is_valid(lab_test_type_id):
        raise HTTPException(400, "Invalid lab_test_type ID")

    existing_Lab_test_type = await DBLab_test_type_entry.find_one(
        DBLab_test_type_entry.id == PydanticObjectId(lab_test_type_id)
    )
    if existing_Lab_test_type is None:
        raise HTTPException(404, f"Lab_test_type {lab_test_type_id} not found")

    if update_data.nssf_id is not None:
        existing_Lab_test_type.nssf_id = update_data.nssf_id
    if update_data.name is not None:
        existing_Lab_test_type.name = update_data.name
    if update_data.unit is not None:
        existing_Lab_test_type.unit = update_data.unit
    if update_data.price is not None:
        existing_Lab_test_type.price = update_data.price
    if update_data.arabic_name is not None:
        existing_Lab_test_type.arabic_name = update_data.arabic_name
    if update_data.search_words is not None:
        existing_Lab_test_type.search_words = update_data.search_words
    if update_data.show_on_home_page is not None:
        existing_Lab_test_type.show_on_home_page = update_data.show_on_home_page
    # An empty number is sent as null, so check that it was sent at all.
    if "pdf_order" in update_data.model_fields_set:
        existing_Lab_test_type.pdf_order = update_data.pdf_order
    if update_data.normal_value_list is not None:
        existing_Lab_test_type.normal_value_list = update_data.normal_value_list
    if update_data.lab_test_category_id is not None:
        existing_Lab_test_type.lab_test_category_id = (
            await validate_lab_test_category_id(update_data.lab_test_category_id)
        )

    await existing_Lab_test_type.replace()

    return existing_Lab_test_type


@router.delete("/{lab_test_type_id}", response_class=Response)
async def delete_lab_test_type(lab_test_type_id: str):
    if not PydanticObjectId.is_valid(lab_test_type_id):
        raise HTTPException(400, "Invalid lab_test_type ID")
    lab_test_type_to_be_deleted = await DBLab_test_type.get(
        PydanticObjectId(lab_test_type_id)
    )
    oid = PydanticObjectId(lab_test_type_id)

    if not lab_test_type_to_be_deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lab_test_type not found",
        )
    # A visit reads the name, unit and normal values from here, so it cannot open without them.
    if await DBLab_test_result.find_one(DBLab_test_result.lab_test_type_id == oid):
        raise HTTPException(409, "This lab test is used in visits, so it cannot be deleted")
    await DBResult_suggestions.find(
        DBResult_suggestions.lab_test_type_id == lab_test_type_id
    ).delete()
    await DBLab_panel.find(DBLab_panel.list_of_test_type_ids == oid).update(
        {"$pull": {"list_of_test_type_ids": oid}}
    )
    await lab_test_type_to_be_deleted.delete()

    return Response(status_code=status.HTTP_204_NO_CONTENT)
