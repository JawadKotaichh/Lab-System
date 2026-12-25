from datetime import date
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel

# Dollars and pounds are never added together, so every total is kept by currency.
Amounts = Dict[str, float]


class PeriodTotals(BaseModel):
    visits: int
    new_patients: int
    billed: Amounts
    paid: Amounts
    other_income: Amounts
    expenses: Amounts
    left: Amounts
    discounts: Amounts
    days_to_results: Optional[float]
    # Visits whose invoice, patient or insurance company is missing or cannot be read.
    unpriced_visits: int


class VisitCount(BaseModel):
    date: date
    visits: int


class NamedVisits(BaseModel):
    name: str
    visits: int


class NamedAmounts(BaseModel):
    name: str
    amounts: Amounts


class OrderedItem(BaseModel):
    name: str
    count: int
    amounts: Amounts


class PeriodStatistics(BaseModel):
    now: PeriodTotals
    before: PeriodTotals
    chart_unit: Literal["day", "month"]
    chart: List[VisitCount]
    companies: List[NamedVisits]
    expenses: List[NamedAmounts]
    items: List[OrderedItem]


class OpenVisit(BaseModel):
    visit_id: str
    patient_name: str
    visit_date: date
    total_results: int
    missing_results: int
    unpaid: float
    currency: str


class OpenVisits(BaseModel):
    count: int
    visits: List[OpenVisit]


class OwedRow(BaseModel):
    name: str
    currency: str
    # One amount for each month in OpenStatistics.owed_months, then everything older.
    amounts: List[float]
    total: float


class MonthMoney(BaseModel):
    month: date
    money_in: Amounts
    expenses: Amounts


class OpenStatistics(BaseModel):
    waiting: OpenVisits
    ready: OpenVisits
    unpaid: OpenVisits
    owed_months: List[date]
    owed: List[OwedRow]
    owed_totals: List[OwedRow]
    # Visits left out of the owed amounts and the monthly money.
    unpriced_visits: int
    months: List[MonthMoney]
