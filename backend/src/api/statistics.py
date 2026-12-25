"""Numbers for the admin statistics page. Nothing here changes saved data."""

from asyncio import gather
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from typing import Iterable, List, Optional
from zoneinfo import ZoneInfo

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, ValidationError

from ..models import Financial_transaction as DBFinancial_transaction
from ..models import Invoice as DBInvoice
from ..models import Patient as DBPatient
from ..models import Visit as DBVisit
from ..models import insurance_company as DBInsurance_company
from ..models import lab_panel as DBLab_panel
from ..models import lab_test_result as DBLab_test_result
from ..models import lab_test_type as DBLab_test_type
from ..schemas.financial_types import Money, Rate, SavedSignedMoney, round_money
from ..schemas.schema_Invoice import LabPanelChanged, LabTestChanged
from ..schemas.schema_Statistics import (
    MonthMoney,
    NamedAmounts,
    NamedVisits,
    OpenStatistics,
    OpenVisit,
    OpenVisits,
    OrderedItem,
    OwedRow,
    PeriodStatistics,
    PeriodTotals,
    VisitCount,
)
from .deps import require_admin
from .Invoice import invoice_subtotal, saved_invoice_prices

router = APIRouter(
    prefix="/statistics", tags=["statistics"], dependencies=[Depends(require_admin)]
)
TZ = ZoneInfo("Asia/Beirut")
MAX_LISTED = 100
# Longer periods are drawn by month.
MAX_DAYS_IN_CHART = 62
ZERO = Decimal("0")


# These read only the fields the page needs, because invoices hold full copies of their tests.
class _VisitRow(BaseModel):
    id: PydanticObjectId = Field(alias="_id")
    patient_id: PydanticObjectId
    posted: bool
    visit_date: datetime
    report_date: datetime


class _TestLine(BaseModel):
    lab_test_id: Optional[str] = None
    name: str
    price: Money


class _PanelLine(BaseModel):
    id: str
    panel_name: str
    lab_panel_price: Money


class _InvoiceRow(BaseModel):
    visit_id: PydanticObjectId
    insurance_company_id: PydanticObjectId
    billing_rate: Optional[Rate] = None
    billing_currency: Optional[str] = None
    adjustment_minor: SavedSignedMoney = ZERO
    total_paid: Money = ZERO
    list_of_tests: List[_TestLine] = []
    list_of_lab_panels: List[_PanelLine] = []
    list_of_lab_tests_ids_changed: List[LabTestChanged] = []
    list_of_lab_panels_ids_changed: List[LabPanelChanged] = []


INVOICE_FIELDS = {
    "visit_id": 1,
    "insurance_company_id": 1,
    "billing_rate": 1,
    "billing_currency": 1,
    "adjustment_minor": 1,
    "total_paid": 1,
    "list_of_tests.lab_test_id": 1,
    "list_of_tests.name": 1,
    "list_of_tests.price": 1,
    "list_of_lab_panels.id": 1,
    "list_of_lab_panels.panel_name": 1,
    "list_of_lab_panels.lab_panel_price": 1,
    "list_of_lab_tests_ids_changed": 1,
    "list_of_lab_panels_ids_changed": 1,
}


class _PatientRow(BaseModel):
    id: PydanticObjectId = Field(alias="_id")
    name: str
    insurance_company_id: PydanticObjectId


class _TestRow(BaseModel):
    id: PydanticObjectId = Field(alias="_id")
    name: str
    price: Money


class _PanelRow(BaseModel):
    id: PydanticObjectId = Field(alias="_id")
    panel_name: str
    lab_panel_price: Money


@dataclass
class _Bill:
    company: str
    currency: str
    billed: Decimal
    paid: Decimal
    discount: Decimal
    # (kind, id), name and price of each test or panel
    items: list[tuple[tuple[str, str], str, Decimal]] = field(default_factory=list)

    @property
    def unpaid(self) -> Decimal:
        # Pounds have no smaller unit, and dollars are paid to the cent.
        places = 0 if self.currency == "LBP" else 2
        return max(round(self.billed - self.paid, places), ZERO)


async def _by_ids(model, ids: Iterable, projection) -> dict:
    ids = list(ids)
    if not ids:
        return {}
    rows = await model.find({"_id": {"$in": ids}}).project(projection).to_list()
    return {row.id: row for row in rows}


async def _load_invoices(invoice_filter: dict) -> list[_InvoiceRow]:
    """Read invoices one by one, so an old one that cannot be read does not stop the page."""
    invoices = []
    async for row in DBInvoice.get_motor_collection().find(invoice_filter, INVOICE_FIELDS):
        try:
            invoices.append(_InvoiceRow.model_validate(row))
        except ValidationError:
            # Its visit is then counted as one without a complete invoice.
            continue
    return invoices


async def _load_bills(visits: list[_VisitRow], invoice_filter: dict) -> dict:
    """Price visits by the same rules as the visits list.

    An invoice with a saved rate keeps its saved prices. An older one uses the
    visit's tests, today's prices for tests it has not saved, and the rate of
    the patient's insurance company.
    """
    invoices, companies = await gather(
        _load_invoices(invoice_filter),
        DBInsurance_company.find_all().to_list(),
    )
    companies_by_id = {company.id: company for company in companies}
    visits_by_id = {visit.id: visit for visit in visits}
    invoices = [invoice for invoice in invoices if invoice.visit_id in visits_by_id]
    old_ids = [row.visit_id for row in invoices if row.billing_rate is None]

    orders = defaultdict(lambda: (set(), set()))
    tests, panels, patients = {}, {}, {}
    if old_ids:
        groups = await DBLab_test_result.aggregate([
            {"$match": {"visit_id": {"$in": old_ids}}},
            {"$group": {"_id": {
                "visit": "$visit_id",
                "test": "$lab_test_type_id",
                "panel": {"$ifNull": ["$lab_panel_id", None]},
            }}},
        ]).to_list()
        for group in groups:
            key = group["_id"]
            visit_tests, visit_panels = orders[key["visit"]]
            if key["panel"] is None:
                visit_tests.add(key["test"])
            else:
                visit_panels.add(key["panel"])
        tests, panels, patients = await gather(
            _by_ids(DBLab_test_type, {i for t, _ in orders.values() for i in t}, _TestRow),
            _by_ids(DBLab_panel, {i for _, p in orders.values() for i in p}, _PanelRow),
            _by_ids(DBPatient, {visits_by_id[i].patient_id for i in old_ids}, _PatientRow),
        )

    bills = {}
    for invoice in invoices:
        test_prices, panel_prices = saved_invoice_prices(invoice)
        names = {("test", str(row.lab_test_id)): row.name for row in invoice.list_of_tests}
        names |= {("panel", row.id): row.panel_name for row in invoice.list_of_lab_panels}
        company_id = invoice.insurance_company_id
        if invoice.billing_rate is None:
            patient = patients.get(visits_by_id[invoice.visit_id].patient_id)
            visit_tests, visit_panels = orders[invoice.visit_id]
            if patient is None or any(
                str(i) not in panel_prices and i not in panels for i in visit_panels
            ):
                continue
            company_id = patient.insurance_company_id
            saved_tests, saved_panels = test_prices, panel_prices
            test_prices, panel_prices = {}, {}
            for i in visit_tests:
                if str(i) in saved_tests:
                    test_prices[str(i)] = saved_tests[str(i)]
                elif i in tests:
                    test_prices[str(i)] = tests[i].price
                    names["test", str(i)] = tests[i].name
            for i in visit_panels:
                if str(i) in saved_panels:
                    panel_prices[str(i)] = saved_panels[str(i)]
                else:
                    panel_prices[str(i)] = panels[i].lab_panel_price
                    names["panel", str(i)] = panels[i].panel_name
        company = companies_by_id.get(company_id)
        if company is None:
            continue
        rate = company.rate if invoice.billing_rate is None else invoice.billing_rate
        subtotal = invoice_subtotal(test_prices, panel_prices, invoice, rate)
        bills[invoice.visit_id] = _Bill(
            company=company.insurance_company_name,
            currency=(invoice.billing_currency or company.currency).upper(),
            billed=round_money(subtotal + invoice.adjustment_minor),
            paid=invoice.total_paid,
            discount=max(-invoice.adjustment_minor, ZERO),
            items=[
                (("test", i), names["test", i], invoice_subtotal({i: price}, {}, invoice, rate))
                for i, price in test_prices.items()
            ] + [
                (("panel", i), names["panel", i], invoice_subtotal({}, {i: price}, invoice, rate))
                for i, price in panel_prices.items()
            ],
        )
    return bills


async def _count_results(match: dict) -> dict:
    """Give the number of results, and of empty results, for each visit."""
    pipeline = [{"$match": match}] if match else []
    pipeline.append({"$group": {
        "_id": "$visit_id",
        "total": {"$sum": 1},
        "missing": {"$sum": {"$cond": [{"$eq": [{"$trim": {"input": "$result"}}, ""]}, 1, 0]}},
    }})
    rows = await DBLab_test_result.aggregate(pipeline).to_list()
    return {row["_id"]: (row["total"], row["missing"]) for row in rows}


def _dates(start: date, end: date) -> dict:
    return {"$gte": datetime.combine(start, time.min), "$lte": datetime.combine(end, time.max)}


async def _load_transactions(start: date, end: date) -> list[tuple]:
    """Load expenses, and income that does not come from a visit, with their day in Lebanon."""
    first = datetime.combine(start, time.min, TZ).astimezone(timezone.utc).replace(tzinfo=None)
    last = datetime.combine(end, time.max, TZ).astimezone(timezone.utc).replace(tzinfo=None)
    rows = await DBFinancial_transaction.find({"date": {"$gte": first, "$lte": last}}).to_list()
    return [
        (row, row.date.replace(tzinfo=timezone.utc).astimezone(TZ).date())
        for row in rows
        # The live database misses amounts stored as exact decimals, so they are compared here.
        if row.amount > 0 and (
            row.type.lower() == "expense"
            or (row.visit_id is None and row.category != "Visit By System")
        )
    ]


def _add(amounts: dict, currency: str, value: Decimal) -> None:
    amounts[currency] = amounts.get(currency, ZERO) + value


def _amounts(amounts: dict) -> dict:
    return {currency: float(round_money(value)) for currency, value in amounts.items() if value}


def _month(day: date) -> date:
    return day.replace(day=1)


def _previous_month(month: date) -> date:
    return _month(month - timedelta(days=1))


def _totals(visits, bills, results, first_visits, transactions, start, end) -> PeriodTotals:
    billed, paid, other, expenses, left, discounts = {}, {}, {}, {}, {}, {}
    chosen = [visit for visit in visits if start <= visit.visit_date.date() <= end]
    waits = []
    for visit in chosen:
        total, missing = results.get(visit.id, (0, 0))
        wait = (visit.report_date.date() - visit.visit_date.date()).days
        if total and not missing and wait >= 0:
            waits.append(wait)
        bill = bills.get(visit.id)
        if bill is None:
            continue
        _add(billed, bill.currency, bill.billed)
        _add(paid, bill.currency, bill.paid)
        _add(left, bill.currency, bill.paid)
        _add(discounts, bill.currency, bill.discount)
    for row, day in transactions:
        if start <= day <= end:
            is_expense = row.type.lower() == "expense"
            _add(expenses if is_expense else other, row.currency.upper(), row.amount)
            _add(left, row.currency.upper(), -row.amount if is_expense else row.amount)
    return PeriodTotals(
        visits=len(chosen),
        new_patients=sum(
            start <= first_visits[patient].date() <= end
            for patient in {visit.patient_id for visit in chosen}
        ),
        billed=_amounts(billed), paid=_amounts(paid), other_income=_amounts(other),
        expenses=_amounts(expenses), left=_amounts(left), discounts=_amounts(discounts),
        days_to_results=round(sum(waits) / len(waits), 1) if waits else None,
        unpriced_visits=sum(visit.id not in bills for visit in chosen),
    )


def _chart(visits, start: date, end: date) -> tuple[str, list[VisitCount]]:
    if (end - start).days < MAX_DAYS_IN_CHART:
        counts = Counter(visit.visit_date.date() for visit in visits)
        days = [start + timedelta(days=i) for i in range((end - start).days + 1)]
        return "day", [VisitCount(date=day, visits=counts[day]) for day in days]
    counts = Counter(
        _month(visit.visit_date.date()) for visit in visits
        if start <= visit.visit_date.date() <= end
    )
    months, month = [], _month(end)
    while month >= _month(start):
        months.append(month)
        month = _previous_month(month)
    return "month", [VisitCount(date=m, visits=counts[m]) for m in reversed(months)]


@router.get("/period", response_model=PeriodStatistics)
async def get_period_statistics(
    start_date: date = Query(...),
    end_date: date = Query(...),
    compare_start: date = Query(...),
    compare_end: date = Query(...),
):
    if end_date < start_date or compare_end < compare_start:
        raise HTTPException(422, "The end date must not be before the start date")
    if min(start_date, compare_start).year < 1900 or max(end_date, compare_end).year > 2200:
        raise HTTPException(422, "Choose dates between 1900 and 2200")

    # One day alone makes a poor chart, so the days before it are shown too.
    chart_start = end_date - timedelta(days=6) if start_date == end_date else start_date
    visits = await DBVisit.find({"$or": [
        {"visit_date": _dates(chart_start, end_date)},
        {"visit_date": _dates(compare_start, compare_end)},
    ]}).project(_VisitRow).to_list()
    ids = [visit.id for visit in visits]
    bills, results, patient_visits, now_money, before_money = await gather(
        _load_bills(visits, {"visit_id": {"$in": ids}}),
        _count_results({"visit_id": {"$in": ids}}),
        DBVisit.get_motor_collection().find(
            {"patient_id": {"$in": list({visit.patient_id for visit in visits})}},
            {"patient_id": 1, "visit_date": 1},
        ).to_list(None),
        _load_transactions(start_date, end_date),
        _load_transactions(compare_start, compare_end),
    )
    # The live database gives back a number, not a date, when it picks the first date itself.
    first_visits = {}
    for row in patient_visits:
        patient, day = row["patient_id"], row["visit_date"]
        first_visits[patient] = min(first_visits.get(patient, day), day)

    companies, expenses = Counter(), defaultdict(dict)
    counts, names, amounts = Counter(), {}, defaultdict(dict)
    for visit in sorted(visits, key=lambda row: row.visit_date):
        bill = bills.get(visit.id)
        if bill is None or not start_date <= visit.visit_date.date() <= end_date:
            continue
        companies[bill.company] += 1
        for key, name, price in bill.items:
            counts[key] += 1
            names[key] = name
            _add(amounts[key], bill.currency, price)
    for row, _ in now_money:
        if row.type.lower() == "expense":
            _add(expenses[row.category.strip()], row.currency.upper(), row.amount)

    unit, chart = _chart(visits, chart_start, end_date)
    return PeriodStatistics(
        now=_totals(visits, bills, results, first_visits, now_money, start_date, end_date),
        before=_totals(visits, bills, results, first_visits, before_money, compare_start, compare_end),
        chart_unit=unit,
        chart=chart,
        companies=[NamedVisits(name=name, visits=n) for name, n in companies.most_common()],
        expenses=[NamedAmounts(name=name, amounts=_amounts(a)) for name, a in expenses.items()],
        items=[
            OrderedItem(name=names[key], count=n, amounts=_amounts(amounts[key]))
            for key, n in counts.most_common()
        ],
    )


@router.get("/open", response_model=OpenStatistics)
async def get_open_statistics():
    """What needs doing now, who still owes money, and this year's money by month."""
    today = datetime.now(TZ).date()
    year_start = today.replace(month=1, day=1)
    visits, results, transactions = await gather(
        DBVisit.find_all().sort("visit_date").project(_VisitRow).to_list(),
        _count_results({}),
        _load_transactions(year_start, today),
    )
    bills = await _load_bills(visits, {})

    owed_months = [_month(today)]
    while len(owed_months) < 3:
        owed_months.append(_previous_month(owed_months[-1]))
    waiting, ready, unpaid = [], [], []
    owed = defaultdict(lambda: [ZERO] * 4)
    money_in, expenses = defaultdict(dict), defaultdict(dict)
    for visit in visits:
        day = visit.visit_date.date()
        total, missing = results.get(visit.id, (0, 0))
        if missing:
            waiting.append(visit)
        elif total and not visit.posted:
            ready.append(visit)
        bill = bills.get(visit.id)
        if bill is None:
            continue
        if year_start <= day <= today:
            _add(money_in[_month(day)], bill.currency, bill.paid)
        if bill.unpaid:
            age = next((i for i, month in enumerate(owed_months) if day >= month), 3)
            owed[bill.company, bill.currency][age] += bill.unpaid
            # The last two months are still normal waiting time.
            if age > 1:
                unpaid.append(visit)
    for row, day in transactions:
        side = expenses if row.type.lower() == "expense" else money_in
        _add(side[_month(day)], row.currency.upper(), row.amount)

    listed = {visit.patient_id for group in (waiting, ready, unpaid) for visit in group[:MAX_LISTED]}
    patients = await _by_ids(DBPatient, listed, _PatientRow)

    def describe(group: list[_VisitRow]) -> OpenVisits:
        rows = []
        for visit in group[:MAX_LISTED]:
            patient, bill = patients.get(visit.patient_id), bills.get(visit.id)
            total, missing = results.get(visit.id, (0, 0))
            rows.append(OpenVisit(
                visit_id=str(visit.id),
                patient_name=patient.name if patient else "Unknown patient",
                visit_date=visit.visit_date.date(),
                total_results=total,
                missing_results=missing,
                unpaid=float(bill.unpaid) if bill else 0,
                currency=bill.currency if bill else "",
            ))
        return OpenVisits(count=len(group), visits=rows)

    def owed_row(name: str, currency: str, values: list[Decimal]) -> OwedRow:
        return OwedRow(name=name, currency=currency, amounts=[float(v) for v in values],
                       total=float(sum(values)))

    totals = defaultdict(lambda: [ZERO] * 4)
    for (_, currency), values in owed.items():
        totals[currency] = [a + b for a, b in zip(totals[currency], values)]
    months = [year_start.replace(month=i) for i in range(1, today.month + 1)]
    return OpenStatistics(
        waiting=describe(waiting), ready=describe(ready), unpaid=describe(unpaid),
        owed_months=owed_months,
        owed=[
            owed_row(name, currency, values)
            for (name, currency), values in sorted(
                owed.items(), key=lambda row: (row[0][1] != "USD", row[0][1], -sum(row[1]))
            )
        ],
        owed_totals=[
            owed_row("", currency, totals[currency])
            for currency in sorted(totals, key=lambda c: (c != "USD", c))
        ],
        unpriced_visits=sum(visit.id not in bills for visit in visits),
        months=[
            MonthMoney(month=m, money_in=_amounts(money_in[m]), expenses=_amounts(expenses[m]))
            for m in months
        ],
    )
