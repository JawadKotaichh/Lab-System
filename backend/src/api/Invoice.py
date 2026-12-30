from collections import defaultdict
from datetime import date, datetime, time, timedelta
from decimal import ROUND_DOWN, Decimal
from fastapi import APIRouter, Depends, HTTPException, Path, status
from ..schemas.schema_Lab_Test_Type import Lab_test_type
from ..models import Invoice as DBInvoice
from ..models import Financial_transaction as DBFinancial_transaction
from ..schemas.schema_Invoice import (
    Invoice,
    InvoiceTotalRow,
    LabPanelChanged,
    LabTestChanged,
    MonthlyInvoiceSummary,
    MonthlyTotals,
    PaginatedInvoices,
    invoiceData,
    update_invoice,
)
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError
from ..schemas.schema_Patient import Patient
from fastapi.responses import Response
from fastapi_pagination import Page
from fastapi_pagination.ext.beanie import apaginate
from typing import Dict, List, Optional
from pydantic import BaseModel, Field
from math import ceil
from fastapi import Query
from beanie import PydanticObjectId
from ..models import Visit as DBVisit
from ..models import Patient as DBPatient
from ..models import insurance_company as DBInsurance_company
from ..models import lab_test_category as DBlab_test_category
from ..models import lab_test_result as DBLab_test_result
from ..models import lab_panel as DBLab_panel
from ..schemas.schema_Lab_Panel import LabPanelResponse
from ..schemas.schema_Lab_Test_Result import Lab_test_result
from ..models import lab_test_category as DBLab_test_category
from ..models import lab_test_type as DBLab_test_type
from .deps import require_admin, require_visit_access
from ..schemas.financial_types import MAX_MONEY, MONEY_QUANTUM, Money, Rate, SavedSignedMoney, round_money
from ..visit_read import VisitReadContext, load_catalog
from ..report_check import make_report_code


def _missing_invoice_orders(orders, saved_tests, saved_panels):
    return [row for row in orders
            if (str(row.lab_panel_id) not in saved_panels if row.lab_panel_id
                else str(row.lab_test_type_id) not in saved_tests)]


async def get_next_sequence(name: str) -> int:
    db = DBInvoice.get_motor_collection().database
    counter = await db["counters"].find_one_and_update(
        {"_id": name},
        {"$inc": {"seq": 1}},
        return_document=ReturnDocument.AFTER,
        upsert=True,
    )
    return counter["seq"]


def empty_invoice(visit: DBVisit, patient: DBPatient, invoice_number: int) -> DBInvoice:
    return DBInvoice(
        id=visit.id,  # A visit gets one invoice, even if two people open it at once.
        visit_id=visit.id,
        list_of_tests=[],
        list_of_lab_panels=[],
        visit_date=visit.visit_date,
        adjustment_minor=0,
        insurance_company_id=patient.insurance_company_id,
        invoice_number=invoice_number,
    )


def empty_payment(visit: DBVisit, patient: DBPatient, currency: str) -> DBFinancial_transaction:
    return DBFinancial_transaction(
        id=visit.id,  # A visit gets one payment row, even if two people save at once.
        type="Income",
        currency=currency,
        date=visit.visit_date,
        amount=0,
        description=f"Paid by: {patient.name}",
        category="Visit By System",
        visit_id=visit.id,
    )


async def refuse_if_paid(visit_ids: list[PydanticObjectId], detail: str) -> None:
    """Deleting a visit deletes its payment, which would lower the income of past months."""
    visits = {"visit_id": {"$in": visit_ids}}
    payments = await DBFinancial_transaction.get_motor_collection().find(visits, {"amount": 1}).to_list(None)
    invoices = await DBInvoice.get_motor_collection().find(visits, {"total_paid": 1}).to_list(None)
    paid = [row["amount"] for row in payments] + [row.get("total_paid", 0) for row in invoices]
    # Compared here because the live database misses amounts stored as exact decimals.
    if any(round_money(str(amount)) > 0 for amount in paid):
        raise HTTPException(409, detail)


async def get_or_create_invoice(visit: DBVisit) -> tuple[DBInvoice, bool]:
    """Also repairs a visit whose saving was cut short before its invoice was made."""
    invoice = await DBInvoice.find_one(DBInvoice.visit_id == visit.id)
    if invoice is not None:
        return invoice, False

    patient = await DBPatient.get(visit.patient_id)
    if patient is None:
        raise HTTPException(status_code=404, detail="Patient for visit not found")
    insurer = await DBInsurance_company.get(patient.insurance_company_id)
    if insurer is None:
        raise HTTPException(status_code=404, detail="Insurance company not found")

    if await DBFinancial_transaction.find_one(DBFinancial_transaction.visit_id == visit.id) is None:
        try:
            await empty_payment(visit, patient, insurer.currency).insert()
        except DuplicateKeyError:
            pass
    invoice = empty_invoice(visit, patient, await get_next_sequence("invoice_number"))
    try:
        await invoice.insert()
    except DuplicateKeyError:
        saved = await DBInvoice.find_one(DBInvoice.visit_id == visit.id)
        if saved is None:
            raise
        return saved, False
    return invoice, True


router = APIRouter(prefix="/invoices", tags=["invoices"])


def invoice_subtotal(tests, panels, invoice, rate: Decimal) -> Decimal:
    changed_tests = {str(item.lab_test_id): item.new_price for item in invoice.list_of_lab_tests_ids_changed}
    changed_panels = {str(item.panel_id): item.new_price for item in invoice.list_of_lab_panels_ids_changed}
    return sum(
        (changed_tests.get(str(test_id), price * rate) for test_id, price in tests.items()), Decimal("0")
    ) + sum(
        (changed_panels.get(str(panel_id), price * rate) for panel_id, price in panels.items()), Decimal("0")
    )


def saved_invoice_prices(invoice):
    return (
        {str(test.lab_test_id): test.price for test in invoice.list_of_tests},
        {str(panel.id): panel.lab_panel_price or Decimal("0") for panel in invoice.list_of_lab_panels},
    )


def saved_invoice_tests(invoice: DBInvoice) -> List[Lab_test_type]:
    return [Lab_test_type(
        lab_test_id=str(test.lab_test_id), nssf_id=test.nssf_id,
        lab_test_category_id=str(test.lab_test_category_id),
        lab_test_category_name=getattr(test, "lab_test_category_name", None),
        name=test.name, unit=test.unit, price=test.price,
        normal_value_list=test.normal_value_list,
    ) for test in invoice.list_of_tests]


async def _calculate_invoice_total(invoice: DBInvoice, visit: DBVisit) -> Decimal:
    patient = await DBPatient.find_one(DBPatient.id == visit.patient_id)
    if patient is None:
        raise HTTPException(status_code=404, detail="Patient for visit not found")

    insurer_id = invoice.insurance_company_id if invoice.billing_rate is not None else patient.insurance_company_id
    insurance_company = await DBInsurance_company.get(insurer_id)
    if insurance_company is None:
        raise HTTPException(status_code=404, detail="Insurance company not found")

    if invoice.billing_rate is None:
        invoice.insurance_company_id = insurance_company.id
        invoice.billing_rate = insurance_company.rate
        invoice.billing_currency = insurance_company.currency
    tests, panels = saved_invoice_prices(invoice)
    total = invoice_subtotal(tests, panels, invoice, invoice.billing_rate)
    return round_money(total + invoice.adjustment_minor)


async def _validate_invoice_total(invoice: DBInvoice, visit: DBVisit) -> None:
    total = await _calculate_invoice_total(invoice, visit)
    if total < 0:
        raise HTTPException(422, "The adjustment makes the net total negative")


# The monthly summary reads only these fields, because invoices hold full copies of their tests.
class _SummaryVisit(BaseModel):
    id: PydanticObjectId = Field(alias="_id")
    patient_id: PydanticObjectId
    visit_date: datetime


class _SummaryOrder(BaseModel):
    visit_id: PydanticObjectId
    lab_test_type_id: PydanticObjectId
    lab_panel_id: Optional[PydanticObjectId] = None


class _SummaryTest(BaseModel):
    lab_test_id: Optional[str] = None
    price: Money


class _SummaryPanel(BaseModel):
    id: str
    lab_panel_price: Money


class _SummaryInvoice(BaseModel):
    invoice_number: int
    visit_id: PydanticObjectId
    billing_rate: Optional[Rate] = None
    billing_currency: Optional[str] = None
    adjustment_minor: SavedSignedMoney = Decimal("0")
    list_of_tests: List[_SummaryTest]
    list_of_lab_panels: List[_SummaryPanel]
    list_of_lab_tests_ids_changed: List[LabTestChanged] = []
    list_of_lab_panels_ids_changed: List[LabPanelChanged] = []

    class Settings:
        projection = {
            "invoice_number": 1,
            "visit_id": 1,
            "billing_rate": 1,
            "billing_currency": 1,
            "adjustment_minor": 1,
            "list_of_tests.lab_test_id": 1,
            "list_of_tests.price": 1,
            "list_of_lab_panels.id": 1,
            "list_of_lab_panels.lab_panel_price": 1,
            "list_of_lab_tests_ids_changed": 1,
            "list_of_lab_panels_ids_changed": 1,
        }


def _invoice_total(invoice, orders, insurer: DBInsurance_company, catalog) -> Decimal:
    """The same total as the full invoice, without building its tests."""
    tests, panels = saved_invoice_prices(invoice)
    rate = invoice.billing_rate
    if rate is None:
        rate = insurer.rate
        catalog_tests, catalog_panels, categories = catalog
        for order in _missing_invoice_orders(orders, tests, panels):
            test = catalog_tests.get(order.lab_test_type_id)
            if test is None or test.lab_test_category_id not in categories:
                raise HTTPException(400, f"Lab test type: {order.lab_test_type_id} not found!")
            if order.lab_panel_id is None:
                tests[str(test.id)] = test.price
                continue
            panel = catalog_panels.get(order.lab_panel_id)
            if panel is None:
                raise HTTPException(400, f"Invalid lab panel id: {order.lab_panel_id}")
            panels[str(panel.id)] = panel.lab_panel_price
        # Saved prices count only for tests that are still in the visit.
        test_ids = {str(order.lab_test_type_id) for order in orders if not order.lab_panel_id}
        panel_ids = {str(order.lab_panel_id) for order in orders if order.lab_panel_id}
        tests = {test_id: tests[test_id] for test_id in test_ids}
        panels = {panel_id: panels[panel_id] for panel_id in panel_ids}
    return round_money(invoice_subtotal(tests, panels, invoice, rate) + invoice.adjustment_minor)


@router.get(
    "/{insurance_company_id}/get_monthly_summary",
    response_model=MonthlyTotals | MonthlyInvoiceSummary | List[invoiceData],
    dependencies=[Depends(require_admin)],
)
async def get_monthly_summary_invoice(
    insurance_company_id: str,
    start_date: date | datetime = Query(...),
    end_date: date | datetime = Query(...),
    include_issues: bool = False,
    totals_only: bool = False,
):
    """The website asks for totals_only. Pages opened before that change still get full invoices."""
    if not PydanticObjectId.is_valid(insurance_company_id):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid insurance company ID: {insurance_company_id}",
        )
    start_day = start_date.date() if isinstance(start_date, datetime) else start_date
    end_day = end_date.date() if isinstance(end_date, datetime) else end_date
    if end_day < start_day:
        raise HTTPException(status_code=400, detail="end_date must be >= start_date")
    date_range = {"$gte": datetime.combine(start_day, time.min)}
    if end_day < date.max:
        date_range["$lt"] = datetime.combine(end_day + timedelta(days=1), time.min)
    insurer_id = PydanticObjectId(insurance_company_id)
    visits = await DBVisit.find({"visit_date": date_range}).project(_SummaryVisit).to_list()
    visits_by_id = {visit.id: visit for visit in visits}
    filters = {
        "insurance_company_id": {"$in": [insurer_id, str(insurer_id)]},
        "$or": [{"visit_id": {"$in": list(visits_by_id)}}, {"visit_date": date_range}],
    }
    if totals_only:
        invoices = await DBInvoice.find(filters).project(_SummaryInvoice).to_list()
        summary = MonthlyTotals(invoices=[], unavailable_invoice_numbers=[])
    else:
        invoices = await DBInvoice.find(filters).to_list()
        summary = MonthlyInvoiceSummary(invoices=[], unavailable_invoice_numbers=[])
    if not invoices:
        return summary if include_issues or totals_only else summary.invoices

    insurance_company = await DBInsurance_company.get(insurer_id)
    if insurance_company is None:
        raise HTTPException(status_code=404, detail="Insurance company not found")

    # A stale invoice date may match even though the linked visit moved outside the range.
    unmatched_ids = {invoice.visit_id for invoice in invoices if invoice.visit_id not in visits_by_id}
    existing_unmatched = await DBVisit.find({"_id": {"$in": list(unmatched_ids)}}).to_list() if unmatched_ids else []
    moved_visit_ids = {visit.id for visit in existing_unmatched}
    visit_ids = [invoice.visit_id for invoice in invoices if invoice.visit_id in visits_by_id and invoice.billing_rate is None]

    patient_ids = list({visits_by_id[invoice.visit_id].patient_id for invoice in invoices if invoice.visit_id in visits_by_id})
    patients = await DBPatient.find({"_id": {"$in": patient_ids}}).to_list()
    patients_by_id = {patient.id: patient for patient in patients}

    orders = await DBLab_test_result.find({"visit_id": {"$in": visit_ids}}).project(_SummaryOrder).to_list()
    orders_by_visit = defaultdict(list)
    for order in orders:
        orders_by_visit[order.visit_id].append(order)

    missing_orders = []
    for invoice in invoices:
        if invoice.billing_rate is not None or invoice.visit_id not in visits_by_id:
            continue
        saved_tests, saved_panels = saved_invoice_prices(invoice)
        missing_orders.extend(_missing_invoice_orders(
            orders_by_visit[invoice.visit_id], saved_tests, saved_panels,
        ))
    tests, panels, categories = await load_catalog(missing_orders)

    rows = []
    for invoice in invoices:
        if invoice.visit_id in moved_visit_ids:
            continue
        db_visit = visits_by_id.get(invoice.visit_id)
        db_patient = patients_by_id.get(db_visit.patient_id) if db_visit else None
        if db_patient is None:
            summary.unavailable_invoice_numbers.append(invoice.invoice_number)
            continue
        try:
            if totals_only:
                row = InvoiceTotalRow(
                    visit_date=db_visit.visit_date,
                    patient_name=db_patient.name,
                    insurance_company_name=insurance_company.insurance_company_name,
                    total=_invoice_total(invoice, orders_by_visit[invoice.visit_id],
                                         insurance_company, (tests, panels, categories)),
                    currency=invoice.billing_currency or insurance_company.currency,
                    has_adjustment=bool(invoice.adjustment_minor),
                )
            else:
                row = await _invoice_from_results(
                    str(db_visit.id), db_visit, invoice,
                    orders=orders_by_visit[invoice.visit_id], db_patient=db_patient,
                    db_insurance_company=insurance_company,
                    context=VisitReadContext(patient=db_patient, insurance=insurance_company,
                        results=orders_by_visit[invoice.visit_id], tests=tests, panels=panels, categories=categories),
                )
            rows.append((db_visit.visit_date, invoice.invoice_number, row))
        except HTTPException as exc:
            if exc.status_code not in (400, 404):
                raise
            summary.unavailable_invoice_numbers.append(invoice.invoice_number)
    summary.invoices = [row for *_, row in sorted(rows, key=lambda item: item[:2])]
    summary.unavailable_invoice_numbers.sort()
    if include_issues or totals_only:
        return summary
    if summary.unavailable_invoice_numbers:
        raise HTTPException(409, "Some invoices could not be priced for this report")
    return summary.invoices


@router.put(
    "/{visit_id}/update_invoice",
    response_model=DBInvoice,
    dependencies=[Depends(require_admin)],
)
async def update_current_invoice(visit_id: str, update_data: update_invoice):
    if update_data.final_total is not None and update_data.adjustment_minor is not None:
        raise HTTPException(422, "Provide either a final invoice total or an adjustment")
    if not PydanticObjectId.is_valid(visit_id):
        raise HTTPException(status_code=400, detail="Invalid visit ID")
    db_visit = await DBVisit.get(PydanticObjectId(visit_id))
    if not db_visit:
        raise HTTPException(
            status_code=400, detail=f"Visit of Id:{visit_id} not found!"
        )

    existing_invoice = await DBInvoice.find_one(DBInvoice.visit_id == db_visit.id)
    if not existing_invoice:
        raise HTTPException(404, f"Invoice with visit id: {db_visit.id} not found")
    if existing_invoice.billing_rate is None and (
        update_data.list_of_tests is None or update_data.list_of_lab_panels is None
    ):
        billing = await _invoice_from_results(
            visit_id, db_visit, existing_invoice
        )
        existing_invoice.list_of_tests = billing.invoice_data.list_of_tests
        existing_invoice.list_of_lab_panels = billing.invoice_data.list_of_lab_panels
    if update_data.list_of_tests is not None or update_data.list_of_lab_panels is not None:
        orders = await DBLab_test_result.find(DBLab_test_result.visit_id == db_visit.id).to_list()
        test_ids = {str(order.lab_test_type_id) for order in orders if not order.lab_panel_id}
        panel_ids = {str(order.lab_panel_id) for order in orders if order.lab_panel_id}
        if (
            update_data.list_of_tests is not None
            and {str(test.lab_test_id) for test in update_data.list_of_tests} != test_ids
        ) or (
            update_data.list_of_lab_panels is not None
            and {str(panel.id) for panel in update_data.list_of_lab_panels} != panel_ids
        ):
            raise HTTPException(409, "Invoice items do not match the saved visit tests. Reload the visit before saving.")
    if update_data.list_of_lab_tests_ids_changed is not None:
        existing_invoice.list_of_lab_tests_ids_changed = (
            update_data.list_of_lab_tests_ids_changed
        )
    if update_data.list_of_lab_panels_ids_changed is not None:
        existing_invoice.list_of_lab_panels_ids_changed = (
            update_data.list_of_lab_panels_ids_changed
        )

    if update_data.adjustment_minor is not None:
        existing_invoice.adjustment_minor = update_data.adjustment_minor
    if update_data.visit_date is not None:
        existing_invoice.visit_date = update_data.visit_date
    if update_data.list_of_tests is not None:
        list_of_test_types: List[Lab_test_type] = []
        category_ids = {PydanticObjectId(test.lab_test_category_id) for test in update_data.list_of_tests}
        categories = {
            category.id: category
            for category in await DBlab_test_category.find({"_id": {"$in": list(category_ids)}}).to_list()
        } if category_ids else {}
        for test in update_data.list_of_tests:
            db_category = categories.get(PydanticObjectId(test.lab_test_category_id))
            if db_category is None:
                raise HTTPException(
                    status_code=404,
                    detail=f"Lab Test category {test.lab_test_category_id} not found",
                )
            lab_test = Lab_test_type(
                lab_test_id=test.lab_test_id,
                lab_test_category_name=db_category.lab_test_category_name,
                nssf_id=test.nssf_id,
                lab_test_category_id=str(test.lab_test_category_id),
                name=test.name,
                unit=test.unit,
                price=test.price,
                normal_value_list=test.normal_value_list,
            )
            list_of_test_types.append(lab_test)
        existing_invoice.list_of_tests = list_of_test_types

    if update_data.list_of_lab_panels is not None:
        existing_invoice.list_of_lab_panels = update_data.list_of_lab_panels
    db_patient = await DBPatient.get(db_visit.patient_id)
    if db_patient is None:
        raise HTTPException(404, "Patient for visit not found")

    insurer_id = existing_invoice.insurance_company_id if existing_invoice.billing_rate is not None else db_patient.insurance_company_id
    if update_data.insurance_company_id is not None:
        if not PydanticObjectId.is_valid(update_data.insurance_company_id):
            raise HTTPException(422, "Invalid insurance company ID")
        insurer_id = PydanticObjectId(update_data.insurance_company_id)

    db_insurance_company = await DBInsurance_company.get(insurer_id)
    if db_insurance_company is None:
        raise HTTPException(404, "Insurance company not found")
    if existing_invoice.billing_rate is None or insurer_id != existing_invoice.insurance_company_id:
        existing_invoice.billing_rate = db_insurance_company.rate
        existing_invoice.billing_currency = db_insurance_company.currency
    existing_invoice.insurance_company_id = insurer_id

    tests, panels = saved_invoice_prices(existing_invoice)
    total_price = invoice_subtotal(tests, panels, existing_invoice, existing_invoice.billing_rate)

    if update_data.final_total is not None:
        existing_invoice.adjustment_minor = update_data.final_total - round_money(total_price)
        if abs(existing_invoice.adjustment_minor) > MAX_MONEY:
            raise HTTPException(422, "The calculated adjustment is too large")
    total_price = round_money(total_price + existing_invoice.adjustment_minor)
    if total_price < 0:
        raise HTTPException(422, "The adjustment makes the net total negative")
    payment = await DBFinancial_transaction.find_one(
        DBFinancial_transaction.visit_id == db_visit.id
    )
    if update_data.total_paid is not None:
        if payment is None:
            raise HTTPException(
                status_code=400,
                detail=f"No financial_transacion found for visit with id: {visit_id}!",
            )
        existing_invoice.total_paid = update_data.total_paid
        payment.amount = update_data.total_paid
    if payment is not None:
        # A payment is always in the currency of its invoice.
        payment.currency = existing_invoice.billing_currency or db_insurance_company.currency
        await payment.replace()
    await existing_invoice.replace()

    return existing_invoice


async def move_invoices_to_insurer(patient: DBPatient, insurer: DBInsurance_company) -> None:
    """Unpaid visits follow their patient to a new insurer.
    Paid visits keep the insurer, rate and currency they were billed with."""
    visits = {visit.id: visit for visit in await DBVisit.find(DBVisit.patient_id == patient.id).to_list()}
    if not visits:
        return
    old_insurer = await DBInsurance_company.get(patient.insurance_company_id)
    moved = []
    for invoice in await DBInvoice.find({"visit_id": {"$in": list(visits)}}).to_list():
        if invoice.total_paid > 0:
            if invoice.billing_rate is None and old_insurer is not None:
                # An older bill still follows the patient. Save the prices it was paid at.
                try:
                    billing = await _invoice_from_results(
                        str(invoice.visit_id), visits[invoice.visit_id], invoice,
                        db_patient=patient, db_insurance_company=old_insurer,
                    )
                except HTTPException:
                    continue  # One of its tests was deleted, so it has no price to save.
                invoice.list_of_tests = billing.invoice_data.list_of_tests
                invoice.list_of_lab_panels = billing.invoice_data.list_of_lab_panels
                invoice.insurance_company_id = old_insurer.id
                invoice.billing_rate = old_insurer.rate
                invoice.billing_currency = old_insurer.currency
                await invoice.replace()
            continue

        saved = invoice.billing_rate is not None
        old_rate = invoice.billing_rate if saved else old_insurer.rate if old_insurer else None
        old_currency = invoice.billing_currency or (old_insurer.currency if old_insurer else None)
        ratio = insurer.rate / old_rate if old_rate else Decimal("0")
        typed_prices = invoice.list_of_lab_tests_ids_changed + invoice.list_of_lab_panels_ids_changed
        if old_currency != insurer.currency and (typed_prices or invoice.adjustment_minor):
            if not saved:
                # Save the bill with its new rate and currency, so trying again never converts it twice.
                try:
                    billing = await _invoice_from_results(
                        str(invoice.visit_id), visits[invoice.visit_id], invoice,
                        db_patient=patient, db_insurance_company=insurer,
                    )
                except HTTPException:
                    continue  # One of its tests was deleted, so it has no price to save.
                invoice.list_of_tests = billing.invoice_data.list_of_tests
                invoice.list_of_lab_panels = billing.invoice_data.list_of_lab_panels
                saved = True
            # Prices and discounts typed by hand are in the old currency.
            for item in typed_prices:
                item.new_price = round_money(item.new_price * ratio)
            invoice.adjustment_minor = round_money(invoice.adjustment_minor * ratio)
        invoice.insurance_company_id = insurer.id
        if saved:
            invoice.billing_rate = insurer.rate
            invoice.billing_currency = insurer.currency
            total = invoice_subtotal(*saved_invoice_prices(invoice), invoice, insurer.rate)
            if total + invoice.adjustment_minor < 0:
                if old_currency == insurer.currency:
                    invoice.adjustment_minor = round_money(invoice.adjustment_minor * ratio)
                # Rounding can still leave the discount slightly above the total.
                invoice.adjustment_minor = max(
                    invoice.adjustment_minor, -total.quantize(MONEY_QUANTUM, rounding=ROUND_DOWN)
                )
        await invoice.replace()
        moved.append(invoice.visit_id)
    await DBFinancial_transaction.find({"visit_id": {"$in": moved}}).update_many(
        {"$set": {"currency": insurer.currency}}
    )


@router.put(
    "/{visit_id}/override_test_price",
    response_model=DBInvoice,
    dependencies=[Depends(require_admin)],
)
async def override_test_price(visit_id: str, body: LabTestChanged):
    if not PydanticObjectId.is_valid(visit_id):
        raise HTTPException(status_code=400, detail="Invalid visit ID")
    if not PydanticObjectId.is_valid(body.lab_test_id):
        raise HTTPException(status_code=400, detail="Invalid lab_test_id")

    db_visit = await DBVisit.get(PydanticObjectId(visit_id))
    if not db_visit:
        raise HTTPException(status_code=404, detail="Visit not found")

    invoice = await DBInvoice.find_one({"visit_id": db_visit.id})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    if invoice.billing_rate is None:
        billing = await _invoice_from_results(visit_id, db_visit, invoice)
        invoice.list_of_tests = billing.invoice_data.list_of_tests
        invoice.list_of_lab_panels = billing.invoice_data.list_of_lab_panels
    invoice.list_of_lab_tests_ids_changed = [
        item for item in invoice.list_of_lab_tests_ids_changed
        if str(item.lab_test_id) != str(body.lab_test_id)
    ] + [body]

    await _validate_invoice_total(invoice, db_visit)
    await invoice.replace()
    return invoice


async def _invoice_from_results(
    visit_id: str, db_visit: DBVisit, db_invoice: DBInvoice,
    *, orders: list | None = None,
    db_patient: DBPatient | None = None,
    db_insurance_company: DBInsurance_company | None = None,
    context: VisitReadContext | None = None,
) -> invoiceData:
    """Build billable membership from saved orders, including blank results.

    Invoice reads preserve existing price snapshots and overrides and never write.
    """

    use_saved_billing = db_invoice.billing_rate is not None
    db_list_of_lab_tests_results = [] if use_saved_billing else orders
    if db_list_of_lab_tests_results is None:
        db_list_of_lab_tests_results = await DBLab_test_result.find(
            DBLab_test_result.visit_id == PydanticObjectId(visit_id)
        ).to_list()

    test_ids = list(dict.fromkeys(str(row.lab_test_type_id) for row in db_list_of_lab_tests_results if not row.lab_panel_id))
    panel_ids = list(dict.fromkeys(str(row.lab_panel_id) for row in db_list_of_lab_tests_results if row.lab_panel_id))
    saved_tests = {test.lab_test_id: test for test in saved_invoice_tests(db_invoice)}
    saved_panels = {str(panel.id): panel for panel in db_invoice.list_of_lab_panels}
    # Existing invoice snapshots remain usable even if catalog items changed
    # or were removed. Only missing invoice items need catalog lookups.
    db_list_of_lab_tests_results = _missing_invoice_orders(
        db_list_of_lab_tests_results, saved_tests, saved_panels,
    )

    if db_patient is None:
        db_patient = await DBPatient.find_one(DBPatient.id == db_visit.patient_id)
    if not db_patient:
        raise HTTPException(
            status_code=400,
            detail=f"Patient of ID: {db_visit.patient_id} not found!",
        )

    insurer_id = db_invoice.insurance_company_id if db_invoice.billing_rate is not None else db_patient.insurance_company_id
    if db_insurance_company is None or (use_saved_billing and db_insurance_company.id != insurer_id):
        db_insurance_company = await DBInsurance_company.get(insurer_id)
    if db_insurance_company is None:
        raise HTTPException(404, f"Insurance company {insurer_id} not found")
    patient_insurance_company_rate = db_invoice.billing_rate if db_invoice.billing_rate is not None else db_insurance_company.rate
    currentPatient = Patient(
        insurance_company_name=db_insurance_company.insurance_company_name,
        DOB=db_patient.DOB,
        patient_id=str(db_patient.id),
        name=db_patient.name,
        gender=db_patient.gender,
        phone_number=db_patient.phone_number,
        insurance_company_id=str(db_patient.insurance_company_id),
    )
    visit_date = db_visit.visit_date

    listOfTests: List[Lab_test_type] = []
    listOfPanels: List[LabPanelResponse] = []
    list_of_individual_test_results: List[Lab_test_result] = []
    panel_to_list_of_tests: Dict[str, List[Lab_test_result]] = defaultdict(list)

    lab_test_type_ids = list(
        dict.fromkeys(
            lab_result.lab_test_type_id
            for lab_result in db_list_of_lab_tests_results
        )
    )
    lab_test_types = list(context.tests.values()) if context is not None else (
        await DBLab_test_type.find({"_id": {"$in": lab_test_type_ids}}).to_list()
        if lab_test_type_ids
        else []
    )
    lab_test_types_by_id = {
        lab_test_type.id: lab_test_type for lab_test_type in lab_test_types
    }

    category_ids = list(
        dict.fromkeys(
            lab_test_type.lab_test_category_id for lab_test_type in lab_test_types
        )
    )
    categories = list(context.categories.values()) if context is not None else (
        await DBLab_test_category.find({"_id": {"$in": category_ids}}).to_list()
        if category_ids
        else []
    )
    categories_by_id = {category.id: category for category in categories}

    lab_panel_ids = list(
        dict.fromkeys(
            lab_result.lab_panel_id
            for lab_result in db_list_of_lab_tests_results
            if lab_result.lab_panel_id
        )
    )
    lab_panels = list(context.panels.values()) if context is not None else (
        await DBLab_panel.find({"_id": {"$in": lab_panel_ids}}).to_list()
        if lab_panel_ids
        else []
    )
    lab_panels_by_id = {lab_panel.id: lab_panel for lab_panel in lab_panels}

    for lab_result in db_list_of_lab_tests_results:
        db_lab_test_type = lab_test_types_by_id.get(lab_result.lab_test_type_id)
        if not db_lab_test_type:
            raise HTTPException(
                status_code=400,
                detail=f"Lab test type: {lab_result.lab_test_type_id} not found!",
            )
        category = categories_by_id.get(db_lab_test_type.lab_test_category_id)
        if not category:
            raise HTTPException(
                status_code=400,
                detail=f"Lab test category: {db_lab_test_type.lab_test_category_id} not found!",
            )
        if lab_result.lab_panel_id:
            panel_to_list_of_tests[lab_result.lab_panel_id].append(lab_result)
        else:
            list_of_individual_test_results.append(lab_result)
            currentLabTest = Lab_test_type(
                name=db_lab_test_type.name,
                lab_test_id=str(db_lab_test_type.id),
                lab_test_category_name=category.lab_test_category_name,
                nssf_id=db_lab_test_type.nssf_id,
                lab_test_category_id=str(db_lab_test_type.lab_test_category_id),
                unit=db_lab_test_type.unit,
                price=db_lab_test_type.price,
                normal_value_list=db_lab_test_type.normal_value_list,
            )
            listOfTests.append(currentLabTest)

    for panel_id in panel_to_list_of_tests:
        lab_tests: List[Lab_test_type] = []
        current_list_of_lab_results: List[Lab_test_result] = panel_to_list_of_tests[
            panel_id
        ]
        for lab_result in current_list_of_lab_results:
            db_lab_test_type = lab_test_types_by_id.get(lab_result.lab_test_type_id)
            if not db_lab_test_type:
                raise HTTPException(
                    status_code=400,
                    detail=f"Lab test type: {lab_result.lab_test_type_id} not found!",
                )
            category = categories_by_id.get(db_lab_test_type.lab_test_category_id)
            if not category:
                raise HTTPException(
                    status_code=400,
                    detail=f"Lab test category: {db_lab_test_type.lab_test_category_id} not found!",
                )
            currentLabTest = Lab_test_type(
                name=db_lab_test_type.name,
                lab_test_id=str(db_lab_test_type.id),
                lab_test_category_name=category.lab_test_category_name,
                nssf_id=db_lab_test_type.nssf_id,
                lab_test_category_id=str(db_lab_test_type.lab_test_category_id),
                unit=db_lab_test_type.unit,
                price=db_lab_test_type.price,
                normal_value_list=db_lab_test_type.normal_value_list,
            )
            lab_tests.append(currentLabTest)

        db_lab_panel = lab_panels_by_id.get(panel_id)
        if not db_lab_panel:
            raise HTTPException(
                status_code=400, detail=f"Invalid lab panel id: {panel_id}"
            )

        lab_panel = LabPanelResponse(
            id=str(db_lab_panel.id),
            nssf_id=db_lab_panel.nssf_id,
            panel_name=db_lab_panel.panel_name,
            lab_tests=lab_tests,
            lab_panel_price=db_lab_panel.lab_panel_price,
            lab_panel_category_id=str(db_lab_panel.lab_panel_category_id),
        )
        listOfPanels.append(lab_panel)
        # totalPrice += db_lab_panel.lab_panel_price

    if use_saved_billing:
        listOfTests = list(saved_tests.values())
        listOfPanels = list(saved_panels.values())
    else:
        resolved_tests = {str(test.lab_test_id): test for test in listOfTests} | saved_tests
        resolved_panels = {str(panel.id): panel for panel in listOfPanels} | saved_panels
        listOfTests = [resolved_tests[test_id] for test_id in test_ids]
        listOfPanels = [resolved_panels[panel_id] for panel_id in panel_ids]
    current_invoice_data = Invoice(
        insurance_company_id=str(db_insurance_company.id),
        list_of_tests=listOfTests,
        list_of_lab_panels=listOfPanels,
        visit_id=visit_id,
        visit_date=visit_date,
        patient_insurance_company_rate=patient_insurance_company_rate,
        adjustment_minor=db_invoice.adjustment_minor,
        invoice_number=db_invoice.invoice_number,
        total_paid=db_invoice.total_paid,
        list_of_lab_panels_ids_changed=db_invoice.list_of_lab_panels_ids_changed,
        list_of_lab_tests_ids_changed=db_invoice.list_of_lab_tests_ids_changed,
    )

    output = invoiceData(
        patient=currentPatient,
        invoice_data=current_invoice_data,
        currency=db_invoice.billing_currency or db_insurance_company.currency,
    )
    return output


@router.post(
    "/{visit_id}/create_empty_invoice",
    response_model=DBInvoice,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new empty invoice",
    dependencies=[Depends(require_admin)],
)
async def create_invoice(visit_id: str, response: Response):
    if not PydanticObjectId.is_valid(visit_id):
        raise HTTPException(status_code=400, detail="Invalid Visit ID")
    db_visit = await DBVisit.find_one(DBVisit.id == PydanticObjectId(visit_id))
    if not db_visit:
        raise HTTPException(
            status_code=400, detail=f"Visit with id: ${visit_id} not found!"
        )

    invoice, created = await get_or_create_invoice(db_visit)
    if not created:
        response.status_code = status.HTTP_200_OK
    return invoice


@router.get("/{visit_id}/fetch_invoice", response_model=invoiceData)
async def get_invoice(
    visit_id: str,
    db_visit: DBVisit = Depends(require_visit_access),
):
    db_invoice, _ = await get_or_create_invoice(db_visit)
    invoice = await _invoice_from_results(visit_id, db_visit, db_invoice)
    invoice.check_code = make_report_code("invoice", db_visit.id)
    return invoice


@router.get(
    "/page/{page_size}/{page_number}",
    response_model=PaginatedInvoices,
    dependencies=[Depends(require_admin)],
)
async def get_invoices_with_page_size(
    page_number: int = Path(..., ge=1),
    page_size: int = Path(..., ge=1, le=100),
    insurance_company_name: str | None = Query(None),
    rate: float | None = Query(None),
):
    offset = (page_number - 1) * page_size
    # mongo_filter: dict[str, Any] = {}
    # if insurance_company_name:
    #     mongo_filter["insurance_company_name"] = {
    #         "$regex": insurance_company_name,
    #         "$options": "i",
    #     }

    # if rate:
    #     expr = {
    #         "$expr": {
    #             "$regexMatch": {
    #                 "input": {"$toString": "$price"},
    #                 "regex": str(rate),
    #             }
    #         }
    #     }
    #     mongo_filter = {"$and": [mongo_filter, expr]}
    # total_number_of_insurance_companies = await DBInvoice.find(mongo_filter).count()

    total_number_of_invoices = await DBInvoice.find().count()
    cursor = DBInvoice.find().skip(offset).limit(page_size)
    page_invoices = await cursor.to_list()
    visits = await DBVisit.find({"_id": {"$in": [invoice.visit_id for invoice in page_invoices]}}).to_list()
    patients = await DBPatient.find({"_id": {"$in": [visit.patient_id for visit in visits]}}).to_list()
    patients_by_id = {patient.id: patient for patient in patients}
    patients_by_visit_id = {visit.id: patients_by_id.get(visit.patient_id) for visit in visits}

    def insurer_id(invoice: DBInvoice) -> PydanticObjectId:
        patient = patients_by_visit_id.get(invoice.visit_id)
        if invoice.billing_rate is None and patient is not None:
            return patient.insurance_company_id
        return invoice.insurance_company_id

    insurers = await DBInsurance_company.find(
        {"_id": {"$in": [insurer_id(invoice) for invoice in page_invoices]}}
    ).to_list()
    rates = {insurer.id: insurer.rate for insurer in insurers}

    allInvoices: List[Invoice] = []
    for invoice in page_invoices:
        rate_now = invoice.billing_rate if invoice.billing_rate is not None else rates.get(insurer_id(invoice))
        if rate_now is None:
            raise HTTPException(404, f"Insurance company {insurer_id(invoice)} not found")
        allInvoices.append(Invoice(
            adjustment_minor=invoice.adjustment_minor,
            list_of_lab_panels=invoice.list_of_lab_panels,
            list_of_tests=saved_invoice_tests(invoice),
            visit_id=str(invoice.visit_id),
            visit_date=invoice.visit_date,
            insurance_company_id=str(insurer_id(invoice)),
            patient_insurance_company_rate=rate_now,
            invoice_number=invoice.invoice_number,
            total_paid=invoice.total_paid,
            list_of_lab_panels_ids_changed=invoice.list_of_lab_panels_ids_changed,
            list_of_lab_tests_ids_changed=invoice.list_of_lab_tests_ids_changed,
        ))

    total_pages = ceil(total_number_of_invoices / page_size)
    result = {
        "TotalNumberOfInvoices": total_number_of_invoices,
        "total_pages": total_pages,
        "invoices": allInvoices,
    }
    return result


@router.get(
    "/",
    response_model=Page[DBInvoice],
    dependencies=[Depends(require_admin)],
)
async def get_all_invoices():
    all_items = DBInvoice.find()
    return await apaginate(all_items)


@router.delete(
    "/{invoice_id}",
    response_class=Response,
    dependencies=[Depends(require_admin)],
)
async def delete_invoice(invoice_id: str):
    if not PydanticObjectId.is_valid(invoice_id):
        raise HTTPException(400, "Invalid invoice ID")
    invoice_to_be_deleted = await DBInvoice.find_one(
        DBInvoice.id == PydanticObjectId(invoice_id)
    )
    if invoice_to_be_deleted is None:
        raise HTTPException(404, f"insurance_company {invoice_id} not found")
    await invoice_to_be_deleted.delete()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
