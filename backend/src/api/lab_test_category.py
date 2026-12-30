from fastapi import APIRouter, Depends, HTTPException, Path, status
from ..models import lab_test_category as DBlab_test_category
from ..models import lab_panel as DBLab_panel
from ..models import lab_test_type as DBLab_test_type
from ..schemas.schema_lab_test_category import lab_test_category, update_lab_test_category
from beanie import PydanticObjectId
from fastapi.responses import Response
from fastapi_pagination import Page
from fastapi_pagination.ext.beanie import apaginate
from math import ceil
from typing import Any, Dict, List
from fastapi import Query
from .deps import require_admin
from ..search import contains
from ..sorting import sorted_page

router = APIRouter(
    prefix="/lab_test_category",
    tags=["lab_test_category"],
    dependencies=[Depends(require_admin)],
)

@router.get("/page/{page_size}/{page_number}",response_model=Dict[str, Any])
async def get_lab_test_category_with_page_size(
    page_number: int = Path(..., ge=1),
    page_size: int = Path(..., ge=1, le=100),
    lab_test_category_name: str | None = Query(None),
    sort_by: str | None = Query(None),
    descending: bool = Query(False),
):
    offset = (page_number - 1) * page_size
    insurance_companies: List[Dict[str, Any]] = []
    
    mongo_filter: dict[str, Any] = {}
    if lab_test_category_name:
        mongo_filter["lab_test_category_name"] = contains(lab_test_category_name)
    
    page_categories = await sorted_page(
        DBlab_test_category, mongo_filter,
        sort_by if sort_by == "lab_test_category_name" else None,
        descending, offset, page_size,
    )
    total_number_of_lab_test_category = await DBlab_test_category.find(mongo_filter).count()

    for current_lab_test_category in page_categories:
        insurance_companies.append({
            "lab_test_category_id": str(current_lab_test_category.id),
            "lab_test_category_name": current_lab_test_category.lab_test_category_name,
        })

    total_pages = ceil(total_number_of_lab_test_category / page_size)
    result= {
        "TotalNumberOfLabTestCategories":total_number_of_lab_test_category,
        "total_pages":total_pages,
        "lab_test_categories":insurance_companies
    }
    return result

@router.get("/all",response_model= List[Dict[str, Any]])
async def getAllTestTypeCategories(
    limit: int = Query(default=100, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> List[Dict[str, Any]]:
    cursor = DBlab_test_category.find().sort("_id").skip(offset).limit(limit)
    lab_test_categories: List[Dict[str, Any]] = []
    async for category in cursor:
        lab_test_categories.append({
            "lab_test_category_id": str(category.id),
            "lab_test_category_name": category.lab_test_category_name,
        })
    return lab_test_categories


@router.post(
    "/",
    response_model=DBlab_test_category,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new lab_test_category",
)
async def create_lab_test_category(data: lab_test_category):
    db_lab_test_category = DBlab_test_category(
        lab_test_category_name=data.lab_test_category_name,
        pdf_order=data.pdf_order,
    )
    new_lab_test_category = await db_lab_test_category.insert()
    if not new_lab_test_category:
        raise HTTPException(status_code=404, detail="lab_test_category was not created")
    return new_lab_test_category


@router.get("/{lab_test_category_id}", response_model=Dict[str, Any])
async def get_lab_test_category(lab_test_category_id: str):
    
    if not PydanticObjectId.is_valid(lab_test_category_id):
        raise HTTPException(400, "Invalid lab_test_category ID")
    lab_test_category = await DBlab_test_category.get(PydanticObjectId(lab_test_category_id))
    
    if not lab_test_category:
        raise HTTPException(404, f"lab_test_category {lab_test_category_id} not found")
    output: Dict[str, Any] = {}
    output["lab_test_category_id"] = str(lab_test_category.id)
    output["lab_test_category_name"] = lab_test_category.lab_test_category_name
    output["pdf_order"] = lab_test_category.pdf_order
    return output


@router.get("/", response_model=Page[DBlab_test_category])
async def get_all_lab_test_categoryes():
    all_items = DBlab_test_category.find()
    return await apaginate(all_items)


@router.put("/{lab_test_category_id}", response_model=DBlab_test_category)
async def Update_lab_test_category(lab_test_category_id: str, update_data: update_lab_test_category):
    if not PydanticObjectId.is_valid(lab_test_category_id):
        raise HTTPException(400, "Invalid lab_test_category ID")

    existing_lab_test_category = await DBlab_test_category.find_one(DBlab_test_category.id == PydanticObjectId(lab_test_category_id))
    if existing_lab_test_category is None:
        raise HTTPException(404, f"lab_test_category {lab_test_category_id} not found")

    if update_data.lab_test_category_name is not None:
        existing_lab_test_category.lab_test_category_name = update_data.lab_test_category_name
    # An empty number is sent as null, so check that it was sent at all.
    if "pdf_order" in update_data.model_fields_set:
        existing_lab_test_category.pdf_order = update_data.pdf_order

    await existing_lab_test_category.replace()

    return existing_lab_test_category


@router.delete("/{lab_test_category_id}", response_class=Response)
async def delete_lab_test_category(lab_test_category_id: str):
    if not PydanticObjectId.is_valid(lab_test_category_id):
        raise HTTPException(400, "Invalid lab_test_category ID")
    lab_test_category_to_be_deleted = await DBlab_test_category.find_one(
        DBlab_test_category.id == PydanticObjectId(lab_test_category_id)
    )
    if lab_test_category_to_be_deleted is None:
        raise HTTPException(404, f"lab_test_category {lab_test_category_id} not found")
    category_id = lab_test_category_to_be_deleted.id
    # Older records can hold the category id as text.
    either_form = {"$in": [category_id, str(category_id)]}
    if await DBLab_test_type.find_one({"lab_test_category_id": either_form}) or await DBLab_panel.find_one(
        {"lab_panel_category_id": either_form}
    ):
        raise HTTPException(409, "This category still has lab tests or panels in it. Move them to another category first")
    await lab_test_category_to_be_deleted.delete()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
