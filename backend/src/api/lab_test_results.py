from collections import defaultdict
from hashlib import sha256
from ..visit_read import VisitReadContext
from math import ceil
from pydantic import BaseModel, Field
from pymongo.errors import DuplicateKeyError
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Path, status

from ..schemas.schema_Patient import Patient
from ..models import lab_test_result as DBLab_test_result
from ..models import Visit as DBVisit
from ..models import lab_test_type as DBLab_test_type
from ..models import lab_test_type_entry as DBLab_test_type_entry
from ..models import Patient as DBPatient
from ..schemas.schema_Lab_Test_Type import Lab_test_type
from ..models import insurance_company as DBInsurance_company
from ..models import lab_test_category as DBLab_test_category
from ..models import lab_panel as DBLab_panel
from ..models import lab_panel_entry as DBLab_panel_entry
from ..schemas.schema_Lab_Test_Result import (
    Lab_test_result,
    paginatedMixedVisitResults,
    patientPanelResult,
    patientTestResult,
    resultListData,
)
from fastapi.responses import Response
from fastapi_pagination import Page
from fastapi_pagination.ext.beanie import apaginate
from typing import Any, Dict, List
from beanie import PydanticObjectId
from .deps import get_current_principal, require_admin, require_visit_access
from ..report_check import make_report_code
from .result_suggestions import count_results
from ..schemas.financial_types import round_money

class _PreviousVisit(BaseModel):
    id: PydanticObjectId = Field(alias="_id")


def _result_id(visit_id: PydanticObjectId, test_id: PydanticObjectId) -> PydanticObjectId:
    """The same test in the same visit always gets this ID, so it cannot be saved twice."""
    return PydanticObjectId(sha256(f"{visit_id}:{test_id}".encode()).digest()[:12])


router = APIRouter(
    prefix="/lab_tests_results",
    tags=["lab_tests_results"],
)


@router.post(
    "/{visit_id}/{lab_panel_id}",
    status_code=status.HTTP_201_CREATED,
    summary="Create a new lab test result panel for a patient in a visit",
    dependencies=[Depends(require_admin)],
)
async def create_lab_panel_result(visit_id: str, lab_panel_id: str):
    if not PydanticObjectId.is_valid(visit_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid visit ID",
        )
    db_lab_panel = await DBLab_panel.find_one(
        DBLab_panel.id == PydanticObjectId(lab_panel_id)
    )
    if not db_lab_panel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lab Test Panel id {lab_panel_id} not found",
        )

    list_of_test_type_ids = db_lab_panel.list_of_test_type_ids
    test_ids_pydantic = [
        PydanticObjectId(t) for t in db_lab_panel.list_of_test_type_ids
    ]

    existing = await DBLab_test_result.find(
        {
            "visit_id": PydanticObjectId(visit_id),
            "lab_test_type_id": {"$in": test_ids_pydantic},
        }
    ).to_list()

    conflicting = [row for row in existing if row.lab_panel_id != db_lab_panel.id]
    if conflicting:
        dup_ids = {str(r.lab_test_type_id) for r in conflicting}
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Some of these tests are already recorded for visit {visit_id}: {', '.join(dup_ids)}",
        )

    # Retrying a partially completed save adds only the missing panel members.
    existing_ids = {row.lab_test_type_id for row in existing}
    added = []
    for test_id in list_of_test_type_ids:
        if not PydanticObjectId.is_valid(test_id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid lab test type ID",
            )
        if PydanticObjectId(test_id) in existing_ids:
            continue
        db_lab_test_result = DBLab_test_result(
            id=_result_id(PydanticObjectId(visit_id), PydanticObjectId(test_id)),
            lab_panel_id=db_lab_panel.id,
            lab_test_type_id=PydanticObjectId(test_id),
            visit_id=PydanticObjectId(visit_id),
            result="",
        )
        try:
            await db_lab_test_result.insert()
        except DuplicateKeyError:
            # Someone added this test at the same moment.
            saved = await DBLab_test_result.get(db_lab_test_result.id)
            if saved is not None and saved.lab_panel_id == db_lab_panel.id:
                continue
            await DBLab_test_result.find({"_id": {"$in": added}}).delete()
            raise HTTPException(409, "A test in this panel was just added to the visit. Reload the visit and try again.")
        added.append(db_lab_test_result.id)


@router.post(
    "/{visit_id}",
    response_model=DBLab_test_result,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new lab test result for a patient in a visit",
    dependencies=[Depends(require_admin)],
)
async def create_lab_test_result(visit_id: str, data: Lab_test_result, background_tasks: BackgroundTasks):
    if not PydanticObjectId.is_valid(visit_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid visit ID",
        )

    visit = await DBVisit.get(PydanticObjectId(visit_id))
    if not visit:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Visit {visit_id} not found",
        )
    if not PydanticObjectId.is_valid(data.lab_test_type_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lab test type {data.lab_test_type_id} not found",
        )
    test = await DBLab_test_type.get(PydanticObjectId(data.lab_test_type_id))
    if not test:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Test type {data.lab_test_type_id} not found",
        )
    existing = await DBLab_test_result.find_one({
        "visit_id": PydanticObjectId(visit_id),
        "lab_test_type_id": PydanticObjectId(data.lab_test_type_id),
    })
    if existing is not None:
        if existing.lab_panel_id is not None:
            raise HTTPException(409, "This test is already included in a panel")
        return existing
    visit_corresponds_to_patient = DBVisit.find(DBVisit.id == visit_id)
    if not visit_corresponds_to_patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Visit {visit_id} is not found",
        )
    db_lab_test_result = DBLab_test_result(
        id=_result_id(visit.id, test.id),
        lab_test_type_id=PydanticObjectId(data.lab_test_type_id),
        visit_id=PydanticObjectId(visit_id),
        result=data.result,
        lab_panel_id=None,
    )
    try:
        created = await db_lab_test_result.insert()
    except DuplicateKeyError:
        # Someone added this test at the same moment.
        saved = await DBLab_test_result.get(db_lab_test_result.id)
        if saved is None:
            raise HTTPException(409, "This test just changed. Reload the visit and try again.")
        if saved.lab_panel_id is not None:
            raise HTTPException(409, "This test is already included in a panel")
        return saved
    background_tasks.add_task(count_results, [(test.id, data.result)])
    return created


@router.get(
    "/completed/{visit_id}",
    response_model=Dict[str, Any],
    dependencies=[Depends(require_admin)],
)
async def get_completed_and_total_results(visit_id: str):
    if not PydanticObjectId.is_valid(visit_id):
        raise HTTPException(status_code=400, detail="Invalid visit ID")
    all_items = await DBLab_test_result.find(
        DBLab_test_result.visit_id == PydanticObjectId(visit_id)
    ).to_list()
    total_number_of_lab_test_results = len(all_items)
    completed = 0
    totalPrice = 0
    visit = await DBVisit.find_one(DBVisit.id == PydanticObjectId(visit_id))
    if not visit:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Visit {visit_id} not found",
        )
    patient = await DBPatient.find_one(
        DBPatient.id == PydanticObjectId(visit.patient_id)
    )
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient {visit.patient_id} not found",
        )
    insurance_company = await DBInsurance_company.find_one(
        DBInsurance_company.id == patient.insurance_company_id
    )
    if not insurance_company:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Insurance Company {patient.insurance_company_id} not found",
        )
    lab_test_type_ids = list(
        dict.fromkeys(item.lab_test_type_id for item in all_items)
    )
    lab_test_types = (
        await DBLab_test_type.find({"_id": {"$in": lab_test_type_ids}}).to_list()
        if lab_test_type_ids
        else []
    )
    lab_test_types_by_id = {lab_test.id: lab_test for lab_test in lab_test_types}

    for item in all_items:
        lab_test = lab_test_types_by_id.get(item.lab_test_type_id)
        if lab_test is not None:
            totalPrice += lab_test.price
        if item.result.strip():
            completed += 1
    FinalTotalPrice = round_money(totalPrice * insurance_company.rate)
    output: Dict[str, Any] = {
        "visit_id": str(visit_id),
        "countOfCompletedResults": completed,
        "totalNumberOfTests": total_number_of_lab_test_results,
        "totalPrice": FinalTotalPrice,
    }
    return output


@router.get(
    "/{visit_id}/get_result_list",
    response_model=resultListData,
)
async def get_result_list(
    visit_id: str,
    db_visit: DBVisit = Depends(require_visit_access),
    include_incomplete: bool = False,
    principal: dict = Depends(get_current_principal),
):
    if include_incomplete:
        require_admin(principal)
    return await build_result_list(
        visit_id, db_visit, include_incomplete,
        posted_history_only=principal["role"] != "admin",
    )


async def build_result_list(
    visit_id: str,
    db_visit: DBVisit,
    include_incomplete: bool,
    context: VisitReadContext | None = None,
    posted_history_only: bool = False,
):
    visit_oid = db_visit.id

    db_patient = context.patient if context is not None else await DBPatient.find_one(DBPatient.id == db_visit.patient_id)
    if not db_patient:
        raise HTTPException(400, detail=f"Patient not found: {db_visit.patient_id}")

    current_results = context.results if context is not None else await DBLab_test_result.find(
        DBLab_test_result.visit_id == visit_oid
    ).to_list()

    current_test_type_ids = {res.lab_test_type_id for res in current_results}

    prev_results_map = {}
    if current_test_type_ids:
        previous_filter: dict[str, Any] = {
            "patient_id": db_patient.id, "visit_date": {"$lt": db_visit.visit_date},
        }
        if posted_history_only:
            previous_filter["posted"] = True
        previous_visits = await DBVisit.find(previous_filter).project(_PreviousVisit).to_list()
        previous_ids = [visit.id for visit in previous_visits]
        if previous_ids:
            pipeline = [
                {
                    "$match": {
                        "lab_test_type_id": {"$in": list(current_test_type_ids)},
                        "visit_id": {"$in": previous_ids},
                        # Skip blank results, so they do not hide an older real one.
                        "result": {"$regex": r"\S"},
                    }
                },
                {
                    "$lookup": {
                        "from": "visits",
                        "localField": "visit_id",
                        "foreignField": "_id",
                        "as": "visit",
                    }
                },
                {"$unwind": "$visit"},
                {
                    "$match": {
                        "visit.patient_id": db_patient.id,
                        "visit.visit_date": {"$lt": db_visit.visit_date},
                    }
                },
                {"$sort": {"visit.visit_date": -1}},
                {
                    "$group": {
                        "_id": "$lab_test_type_id",
                        "prev_result": {"$first": "$result"},
                        "prev_date": {"$first": "$visit.visit_date"},
                    }
                },
            ]

            async for doc in DBLab_test_result.aggregate(pipeline):
                prev_results_map[doc["_id"]] = {
                    "result": doc["prev_result"],
                    "date": doc["prev_date"],
                }

    visible_results = current_results if include_incomplete else [
        test_result
        for test_result in current_results
        if test_result.result and test_result.result.strip()
    ]
    lab_test_type_ids = list(
        dict.fromkeys(
            test_result.lab_test_type_id for test_result in visible_results
        )
    )
    lab_test_types = list(context.tests.values()) if context is not None else (
        await DBLab_test_type_entry.find({"_id": {"$in": lab_test_type_ids}}).to_list()
        if lab_test_type_ids
        else []
    )
    lab_test_types_by_id = {
        lab_test_type.id: lab_test_type for lab_test_type in lab_test_types
    }

    panel_ids = list(
        dict.fromkeys(
            test_result.lab_panel_id
            for test_result in visible_results
            if test_result.lab_panel_id
        )
    )
    lab_panels = list(context.panels.values()) if context is not None else (
        await DBLab_panel_entry.find({"_id": {"$in": panel_ids}}).to_list()
        if panel_ids
        else []
    )
    lab_panels_by_id = {lab_panel.id: lab_panel for lab_panel in lab_panels}

    category_ids = list(
        dict.fromkeys(
            [lab_test_type.lab_test_category_id for lab_test_type in lab_test_types]
            + [lab_panel.lab_panel_category_id for lab_panel in lab_panels]
        )
    )
    categories = list(context.categories.values()) if context is not None else (
        await DBLab_test_category.find({"_id": {"$in": category_ids}}).to_list()
        if category_ids
        else []
    )
    categories_by_id = {category.id: category for category in categories}

    list_of_standalone_test_results = []
    panels_to_list_of_tests = defaultdict(list)

    for test_result in visible_results:
        db_lab_test_type = lab_test_types_by_id.get(test_result.lab_test_type_id)
        if not db_lab_test_type:
            raise HTTPException(
                400, detail=f"Invalid lab test type ID {test_result.lab_test_type_id}"
            )
        lab_test_type_category = categories_by_id.get(
            db_lab_test_type.lab_test_category_id
        )
        if not lab_test_type_category:
            raise HTTPException(
                400,
                detail=f"Invalid lab test category ID {db_lab_test_type.lab_test_category_id}",
            )
        prev_data = prev_results_map.get(test_result.lab_test_type_id) or {
            "result": None,
            "date": None,
        }

        lab_test_type = Lab_test_type(
            lab_test_id=str(db_lab_test_type.id),
            name=db_lab_test_type.name,
            nssf_id=db_lab_test_type.nssf_id,
            lab_test_category_id=str(db_lab_test_type.lab_test_category_id),
            unit=db_lab_test_type.unit,
            normal_value_list=db_lab_test_type.normal_value_list,
            price=db_lab_test_type.price,
            lab_test_category_name=lab_test_type_category.lab_test_category_name,
        )

        current_test_result = patientTestResult(
            lab_test_result_id=str(test_result.id),
            lab_test_type=lab_test_type,
            lab_test_type_id=str(db_lab_test_type.id),
            result=test_result.result,
            prev_result=prev_data.get("result"),
            prev_date=prev_data.get("date"),
            pdf_order=db_lab_test_type.pdf_order,
            pdf_category_order=lab_test_type_category.pdf_order,
        )

        if test_result.lab_panel_id:
            panels_to_list_of_tests[test_result.lab_panel_id].append(
                current_test_result
            )
        else:
            list_of_standalone_test_results.append(current_test_result)

    list_of_panel_results = []
    for panel_id, test_results in panels_to_list_of_tests.items():
        db_lab_panel = lab_panels_by_id.get(panel_id)
        if not db_lab_panel:
            raise HTTPException(404, detail=f"Panel not found: {panel_id}")

        db_category = categories_by_id.get(db_lab_panel.lab_panel_category_id)
        if not db_category:
            raise HTTPException(404, detail="Panel category not found")

        list_of_panel_results.append(
            patientPanelResult(
                lab_panel_price=db_lab_panel.lab_panel_price,
                lab_panel_id=str(db_lab_panel.id),
                lab_panel_name=db_lab_panel.panel_name,
                list_of_test_results=test_results,
                lab_panel_category_id=str(db_lab_panel.lab_panel_category_id),
                lab_panel_category_name=db_category.lab_test_category_name,
                pdf_order=db_lab_panel.pdf_order,
                pdf_category_order=db_category.pdf_order,
            )
        )

    db_insurance_company = context.insurance if context is not None else await DBInsurance_company.find_one(
        DBInsurance_company.id == db_patient.insurance_company_id
    )
    insurance_name = (
        db_insurance_company.insurance_company_name if db_insurance_company else ""
    )

    patient = Patient(
        patient_id=str(db_patient.id),
        name=db_patient.name,
        gender=db_patient.gender,
        phone_number=db_patient.phone_number,
        insurance_company_id=str(db_patient.insurance_company_id),
        insurance_company_name=insurance_name,
        DOB=db_patient.DOB,
    )
    return resultListData(
        report_date=db_visit.report_date,
        visit_date=db_visit.visit_date,
        patient=patient,
        visit_id=visit_id,
        check_code=make_report_code("result", visit_oid),
        list_of_standalone_test_results=list_of_standalone_test_results,
        list_of_panel_results=list_of_panel_results,
    )


@router.get(
    "/page/{visit_id}/{page_size}/{page_number}",
    response_model=paginatedMixedVisitResults,
    dependencies=[Depends(require_admin)],
)
async def get_Lab_test_results_with_page_size(
    visit_id: str,
    page_size: int = Path(..., ge=1, le=100),
    page_number: int = Path(..., ge=1),
    # result: str | None = Query(None),
    # lab_test_type_id: str | None = Query(None),
):
    if not PydanticObjectId.is_valid(visit_id):
        raise HTTPException(status_code=400, detail="Invalid visit ID")
    offset = (page_number - 1) * page_size
    mongo_filter_lab_test_results: dict[str, Any] = {}
    if visit_id:
        mongo_filter_lab_test_results["visit_id"] = PydanticObjectId(visit_id)
    # if result:
    #     mongo_filter["result"] = {"$regex": result, "$options": "i"}
    # if lab_test_type_id:
    #     mongo_filter["lab_test_type_id"] = {"$regex": lab_test_type_id, "$options": "i"}
    total_number_of_lab_test_results = await DBLab_test_result.find(
        mongo_filter_lab_test_results
    ).count()
    cursor = (
        DBLab_test_result.find(mongo_filter_lab_test_results)
        .skip(offset)
        .limit(page_size)
    )
    page_results = await cursor.to_list()

    lab_test_type_ids = list(
        dict.fromkeys(result.lab_test_type_id for result in page_results)
    )
    lab_test_types = (
        await DBLab_test_type.find({"_id": {"$in": lab_test_type_ids}}).to_list()
        if lab_test_type_ids
        else []
    )
    lab_test_types_by_id = {
        lab_test_type.id: lab_test_type for lab_test_type in lab_test_types
    }

    panel_ids = list(
        dict.fromkeys(
            result.lab_panel_id for result in page_results if result.lab_panel_id
        )
    )
    lab_panels = (
        await DBLab_panel.find({"_id": {"$in": panel_ids}}).to_list()
        if panel_ids
        else []
    )
    lab_panels_by_id = {panel.id: panel for panel in lab_panels}

    category_ids = list(
        dict.fromkeys(
            [test_type.lab_test_category_id for test_type in lab_test_types]
            + [panel.lab_panel_category_id for panel in lab_panels]
        )
    )
    categories = (
        await DBLab_test_category.find({"_id": {"$in": category_ids}}).to_list()
        if category_ids
        else []
    )
    categories_by_id = {category.id: category for category in categories}

    list_of_standalone_test_results: List[patientTestResult] = []
    list_of_panel_results: List[patientPanelResult] = []
    panels_to_list_of_tests: dict[PydanticObjectId, List[patientTestResult]] = {}

    for test_result in page_results:
        db_lab_test_type = lab_test_types_by_id.get(test_result.lab_test_type_id)
        if db_lab_test_type is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid lab test type ID {test_result.lab_test_type_id}",
            )
        lab_test_type_category = categories_by_id.get(
            db_lab_test_type.lab_test_category_id
        )
        if lab_test_type_category is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid lab test category ID {db_lab_test_type.lab_test_category_id}",
            )
        lab_test_type = Lab_test_type(
            lab_test_id=str(db_lab_test_type.id),
            name=db_lab_test_type.name,
            nssf_id=db_lab_test_type.nssf_id,
            lab_test_category_id=str(db_lab_test_type.lab_test_category_id),
            unit=db_lab_test_type.unit,
            normal_value_list=db_lab_test_type.normal_value_list,
            price=db_lab_test_type.price,
            lab_test_category_name=lab_test_type_category.lab_test_category_name,
        )
        current_test_result = patientTestResult(
            lab_test_result_id=str(test_result.id),
            lab_test_type=lab_test_type,
            lab_test_type_id=str(db_lab_test_type.id),
            result=test_result.result,
        )

        if test_result.lab_panel_id is not None:
            panel_id = test_result.lab_panel_id
            db_lab_panel = lab_panels_by_id.get(panel_id)
            if db_lab_panel is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Panel {test_result.lab_panel_id} not found",
                )
            if db_lab_panel.id not in panels_to_list_of_tests:
                panels_to_list_of_tests[panel_id] = []
            panels_to_list_of_tests[panel_id].append(current_test_result)

        else:
            list_of_standalone_test_results.append(current_test_result)

    for panel_id, test_results in panels_to_list_of_tests.items():
        db_lab_panel = lab_panels_by_id.get(panel_id)
        if db_lab_panel is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Panel {panel_id} not found",
            )
        db_category = categories_by_id.get(db_lab_panel.lab_panel_category_id)
        if db_category is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Lab Category with id: {db_lab_panel.lab_panel_category_id} not found",
            )
        list_of_panel_results.append(
            patientPanelResult(
                lab_panel_price=db_lab_panel.lab_panel_price,
                lab_panel_id=str(db_lab_panel.id),
                lab_panel_name=db_lab_panel.panel_name,
                list_of_test_results=test_results,
                lab_panel_category_id=str(db_lab_panel.lab_panel_category_id),
                lab_panel_category_name=db_category.lab_test_category_name,
            )
        )

    total_pages = ceil(total_number_of_lab_test_results / page_size)
    output = paginatedMixedVisitResults(
        visit_id=str(visit_id),
        list_of_standalone_test_results=list_of_standalone_test_results,
        list_of_panel_results=list_of_panel_results,
        TotalNumberOfLabTestResults=total_number_of_lab_test_results,
        total_pages=total_pages,
    )
    return output


@router.get(
    "/{lab_test_result_id}",
    response_model=DBLab_test_result,
    dependencies=[Depends(require_admin)],
)
async def get_lab_test_result(lab_test_result_id: str):
    lab_test_result = await DBLab_test_result.get(PydanticObjectId(lab_test_result_id))
    if not lab_test_result:
        raise HTTPException(404, f"lab_test_result {lab_test_result_id} not found")
    return lab_test_result


@router.get(
    "/",
    response_model=Page[DBLab_test_result],
    dependencies=[Depends(require_admin)],
)
async def get_all_lab_test_results(visit_id: str):
    all_items = DBLab_test_result.find(
        DBLab_test_result.visit_id == PydanticObjectId(visit_id)
    )
    return await apaginate(all_items)




@router.delete(
    "/delete_panels/{visit_id}/{lab_panel_id}",
    response_class=Response,
    dependencies=[Depends(require_admin)],
)
async def delete_lab_panel_result(visit_id: str, lab_panel_id: str):
    lab_panel_to_be_deleted = await DBLab_panel.find_one(
        DBLab_panel.id == PydanticObjectId(lab_panel_id)
    )
    if not lab_panel_to_be_deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lab panel of id: {lab_panel_id} not found",
        )
    lab_test_results_to_be_deleted = DBLab_test_result.find(
        DBLab_test_result.lab_panel_id == PydanticObjectId(lab_panel_id),
        DBLab_test_result.visit_id == PydanticObjectId(visit_id),
    )
    await lab_test_results_to_be_deleted.delete()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete(
    "/{lab_test_result_id}",
    response_class=Response,
    dependencies=[Depends(require_admin)],
)
async def delete_lab_test_result(lab_test_result_id: str):
    if not PydanticObjectId.is_valid(lab_test_result_id):
        raise HTTPException(400, "Invalid lab_test_result ID")

    lab_test_result_to_be_deleted = await DBLab_test_result.get(
        PydanticObjectId(lab_test_result_id)
    )
    if not lab_test_result_to_be_deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lab_test_result {lab_test_result_id} not found",
        )
    await lab_test_result_to_be_deleted.delete()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
