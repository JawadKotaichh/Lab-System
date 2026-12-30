from math import isfinite
from typing import Annotated, Any, List, Optional
from pydantic import ConfigDict, BaseModel, Field, StringConstraints, field_validator
from typing import Union
from .financial_types import Money
from .schema_lab_test_category import PdfOrder


class DescriptionOnly(BaseModel):
    description: Optional[str]


class WithLimit(BaseModel):
    description: Optional[str]
    # When off, only the description is written. The star still follows the limit.
    show_limit: bool = True


class UpperBoundOnly(WithLimit):
    upper_bound_value: float


class LowerBoundOnly(WithLimit):
    lower_bound_value: float


class UpperAndLowerBound(WithLimit):
    upper_bound_value: float
    lower_bound_value: float


class PositiveOrNegative(WithLimit):
    normal_value: str


class TiterBelow(WithLimit):
    """Normal below a dilution. 40 means "<1/40": 1/20 is normal and 1/80 is not."""

    titer_limit: int


class NormalValueByGender(BaseModel):
    description: Optional[str]
    male_normal_value_type: Union[
        UpperAndLowerBound, UpperBoundOnly, LowerBoundOnly, PositiveOrNegative, TiterBelow
    ]
    female_normal_value_type: Union[
        UpperAndLowerBound, UpperBoundOnly, LowerBoundOnly, PositiveOrNegative, TiterBelow
    ]


def check_normal_values(values: Any) -> Any:
    """Refuse a limit that is not a number, or a lower limit above the upper one.

    This runs on the sent values, because the models above ignore a limit they cannot read.
    It is only for saving, so tests already saved with a wrong range can still be opened.
    """
    for value in values if isinstance(values, list) else []:
        if not isinstance(value, dict):
            continue
        check_normal_values([value.get("male_normal_value_type"), value.get("female_normal_value_type")])
        if "titer_limit" in value:
            limit = value["titer_limit"]
            if isinstance(limit, bool) or not isinstance(limit, int) or limit < 1:
                raise ValueError("The dilution must be like 1/40.")
        limits = {}
        for key, label in (("lower_bound_value", "lower"), ("upper_bound_value", "upper")):
            if key not in value:
                continue
            try:
                limits[label] = float(value[key])
            except (TypeError, ValueError):
                limits[label] = float("nan")
            if not isfinite(limits[label]):
                raise ValueError(f"The {label} bound must be a number.")
        if len(limits) == 2 and limits["lower"] > limits["upper"]:
            raise ValueError("The lower bound cannot be above the upper bound.")
    return values


class Lab_test_type(BaseModel):
    lab_test_id: Optional[str] = Field(default=None)
    nssf_id: int = Field(...)
    lab_test_category_id: str = Field(...)
    lab_test_category_name: Optional[str] = Field(default=None)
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

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        json_schema_extra={
            "example": {
                "nssf_id": 8000,
                "lab_test_category_id": "68573ff6389dfecf5abc2638",
                "name": "FBS",
                "unit": "mg/dL",
                "price": 10,
            }
        },
    )


SearchText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]


class Lab_test_type_entry(Lab_test_type):
    """A test with the details used by the home page search and the result PDF."""

    arabic_name: SearchText = ""
    search_words: SearchText = ""
    show_on_home_page: bool = True
    pdf_order: Optional[PdfOrder] = None


class create_Lab_test_type_model(Lab_test_type_entry):
    _check_normal_values = field_validator("normal_value_list", mode="before")(check_normal_values)


class update_Lab_test_type_model(BaseModel):
    _check_normal_values = field_validator("normal_value_list", mode="before")(check_normal_values)

    nssf_id: Optional[int] = None
    lab_test_category_id: Optional[str] = None
    lab_test_category_name: Optional[str] = Field(default=None)
    name: Optional[str] = None
    unit: Optional[str] = None
    price: Optional[Money] = None
    arabic_name: Optional[SearchText] = None
    search_words: Optional[SearchText] = None
    show_on_home_page: Optional[bool] = None
    pdf_order: Optional[PdfOrder] = None
    normal_value_list: Optional[
        List[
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
    ]

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        json_schema_extra={
            "example": {
                "nssf_id": 9002,
                "lab_test_category_id": "68573ff6389dfecf5abc2638",
                "name": "FBS",
                "unit": "mg/dL",
                "price": 10,
            }
        },
    )
