from datetime import datetime, timezone
from pydantic import Field
from typing import List, Literal, Optional

from beanie import Document, PydanticObjectId

from typing import Union

from pymongo import ASCENDING, IndexModel

from .schemas.schema_Invoice import LabPanelChanged, LabTestChanged
from .schemas.financial_types import Money, Rate, SavedSignedMoney

from .schemas.schema_Lab_Test_Type import (
    NormalValueByGender,
    PositiveOrNegative,
    UpperAndLowerBound,
    UpperBoundOnly,
    DescriptionOnly,
    LowerBoundOnly,
    TiterBelow,
)

from .schemas.schema_Lab_Panel import LabPanelResponse


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Visit(Document):
    patient_id: PydanticObjectId = Field(...)
    posted: bool = Field(...)
    visit_date: datetime = Field(...)
    report_date: datetime = Field(...)

    class Settings:
        name = "visits"
        indexes = [
            IndexModel([("patient_id", ASCENDING)], name="idx_visit_patient_id"),
            IndexModel([("visit_date", ASCENDING)], name="idx_visit_date"),
            IndexModel(
                [("patient_id", ASCENDING), ("visit_date", ASCENDING)],
                name="idx_visit_patient_id_visit_date",
            ),
        ]


class Patient(Document):
    name: str = Field(...)
    gender: str = Field(...)
    DOB: datetime = Field(...)
    phone_number: str = Field(...)
    insurance_company_id: PydanticObjectId = Field(...)

    class Settings:
        name = "patients"
        indexes = [
            IndexModel([("name", ASCENDING)], name="idx_patient_name"),
            IndexModel([("phone_number", ASCENDING)], name="idx_patient_phone_number"),
            IndexModel(
                [("insurance_company_id", ASCENDING)],
                name="idx_patient_insurance_company_id",
            ),
        ]


class Admin(Document):
    name: Optional[str] = None
    username: str = Field(...)
    password_hashed: str = Field(...)
    is_active: bool = Field(...)

    class Settings:
        name = "admins"


class User(Document):
    user_id: PydanticObjectId = Field(...)
    username: str = Field(...)
    password_hashed: str = Field(...)

    class Settings:
        name = "users"
        indexes = [
            IndexModel([("user_id", 1)], unique=True),
        ]


class Session(Document):
    user_id: PydanticObjectId = Field(...)
    role: Literal["admin", "patient"] = Field(...)
    refresh_hash: str = Field(...)
    created_at: datetime = Field(default_factory=utcnow)
    expires_at: datetime = Field(...)
    revoked: bool = Field(...)

    class Settings:
        name = "sessions"
        indexes = [
            IndexModel([("refresh_hash", ASCENDING)], name="idx_session_refresh_hash"),
            IndexModel([("user_id", ASCENDING)], name="idx_session_user_id"),
        ]


class lab_test_type(Document):
    lab_test_id: Optional[str] = Field(default="")
    nssf_id: int = Field(...)
    lab_test_category_id: PydanticObjectId = Field(...)
    name: str = Field(...)
    unit: str = Field(...)
    price: Money = Field(...)
    normal_value_list: List[
        Union[
            DescriptionOnly,
            NormalValueByGender,
            UpperBoundOnly,
            LowerBoundOnly,
            UpperAndLowerBound,
            PositiveOrNegative,
            TiterBelow,
        ]
    ]
    # lower_bound: Union[str, float] = Field(...)
    # upper_bound: Union[str, float] = Field(...)

    class Settings:
        name = "lab_test_type"


# Invoices store a copy of lab_test_type and LabPanelResponse. The home page fields and
# pdf_order are kept out of those, so they are never copied into invoices. Any code that saves
# a test or a panel must use these two classes, or it would erase those fields.
class lab_test_type_entry(lab_test_type):
    arabic_name: str = ""
    search_words: str = ""
    show_on_home_page: bool = True
    pdf_order: Optional[int] = None

    class Settings:
        name = "lab_test_type"


class lab_test_result(Document):
    lab_test_type_id: PydanticObjectId = Field(...)
    visit_id: PydanticObjectId = Field(...)
    result: str = Field(...)
    lab_panel_id: PydanticObjectId | None = None

    class Settings:
        name = "lab_tests_results"
        indexes = [
            IndexModel([("visit_id", ASCENDING)], name="idx_lab_result_visit_id"),
            IndexModel(
                [("lab_test_type_id", ASCENDING)],
                name="idx_lab_result_lab_test_type_id",
            ),
            IndexModel(
                [("visit_id", ASCENDING), ("lab_test_type_id", ASCENDING)],
                name="idx_lab_result_visit_id_lab_test_type_id",
            ),
        ]


class insurance_company(Document):
    insurance_company_name: str = Field(...)
    rate: Rate = Field(...)
    currency: str = Field(...)

    class Settings:
        name = "insurance_company"
        indexes = [
            IndexModel(
                [("insurance_company_name", ASCENDING)],
                name="idx_insurance_company_name",
            ),
        ]


class lab_test_category(Document):
    lab_test_category_name: str = Field(...)
    # Lower numbers come first in the result PDF. Empty ones come last, from A to Z.
    pdf_order: Optional[int] = None

    class Settings:
        name = "lab_test_category"


class lab_panel(Document):
    nssf_id: int = Field(...)
    panel_name: str = Field(...)
    lab_panel_price: Money = Field(...)
    lab_panel_category_id: PydanticObjectId = Field(...)
    list_of_test_type_ids: List[PydanticObjectId] = Field(...)

    class Settings:
        name = "lab_panel"


class lab_panel_entry(lab_panel):
    arabic_name: str = ""
    search_words: str = ""
    pdf_order: Optional[int] = None

    class Settings:
        name = "lab_panel"


class Result_suggestions(Document):
    lab_test_type_id: str = Field(...)
    value: str = Field(...)
    use_count: int = Field(...)

    class Settings:
        name = "result_suggestions"
        indexes = [
            IndexModel(
                [("lab_test_type_id", ASCENDING)],
                name="idx_result_suggestion_lab_test_type_id",
            ),
            IndexModel([("value", ASCENDING)], name="idx_result_suggestion_value"),
            IndexModel(
                [("use_count", ASCENDING)],
                name="idx_result_suggestion_use_count",
            ),
            IndexModel(
                [
                    ("lab_test_type_id", ASCENDING),
                    ("value", ASCENDING),
                    ("use_count", ASCENDING),
                ],
                name="idx_result_suggestion_lookup",
            ),
        ]


class Invoice(Document):
    invoice_number: int = Field(...)
    list_of_tests: List[lab_test_type] = Field(...)
    list_of_lab_panels: List[LabPanelResponse] = Field(...)
    visit_id: PydanticObjectId = Field(...)
    visit_date: datetime = Field(...)
    adjustment_minor: SavedSignedMoney = Field(default=0)
    insurance_company_id: PydanticObjectId = Field(...)
    billing_rate: Optional[Rate] = None
    billing_currency: Optional[str] = None
    total_paid: Money = Field(default=0)
    list_of_lab_tests_ids_changed: List[LabTestChanged] = Field(default=[])
    list_of_lab_panels_ids_changed: List[LabPanelChanged] = Field(default=[])

    class Settings:
        name = "Invoice"
        indexes = [
            IndexModel(
                [("visit_id", ASCENDING)],
                name="idx_invoice_visit_id",
            ),
            IndexModel(
                [("insurance_company_id", ASCENDING)],
                name="idx_invoice_insurance_company_id",
            ),
            IndexModel([("visit_date", ASCENDING)], name="idx_invoice_visit_date"),
            IndexModel(
                [("insurance_company_id", ASCENDING), ("visit_date", ASCENDING)],
                name="idx_invoice_insurance_company_id_visit_date",
            ),
        ]


class Financial_transaction(Document):
    type: str = Field(...)
    date: datetime = Field(...)
    amount: Money = Field(...)
    currency: str = Field(...)
    description: str = Field(default="")
    category: str = Field(...)
    visit_id: Optional[PydanticObjectId] = Field(default=None)

    class Settings:
        name = "financial_transactions"
        indexes = [
            IndexModel([("date", ASCENDING)], name="idx_date"),
            IndexModel([("currency", ASCENDING)], name="idx_currency"),
            IndexModel([("type", ASCENDING)], name="idx_type"),
            IndexModel([("category", ASCENDING)], name="idx_category"),
            IndexModel(
                [("date", ASCENDING), ("type", ASCENDING), ("currency", ASCENDING)],
                name="idx_date_type_currency",
            ),
            IndexModel([("visit_id", ASCENDING)], name="idx_transaction_visit_id"),
        ]
