from decimal import Decimal, ROUND_HALF_UP
from typing import Annotated

from bson import Decimal128
from pydantic import BeforeValidator, Field, PlainSerializer


MAX_MONEY = Decimal("1000000000000")
MONEY_QUANTUM = Decimal("0.001")


def round_money(value: Decimal | int | float | str) -> Decimal:
    """Round calculated monetary values to three decimals using half-up."""

    return Decimal(str(value)).quantize(MONEY_QUANTUM, rounding=ROUND_HALF_UP)


def _as_json_number(value: Decimal) -> float:
    """Keep the existing numeric API contract while storing exact decimals."""

    return float(value)


def _from_bson_decimal(value: object) -> object:
    """Decode Beanie's BSON decimal storage before applying numeric validation."""
    return value.to_decimal() if isinstance(value, Decimal128) else value


Money = Annotated[
    Decimal,
    Field(ge=Decimal("0"), le=MAX_MONEY, max_digits=16, decimal_places=3),
    BeforeValidator(_from_bson_decimal),
    PlainSerializer(_as_json_number, return_type=float, when_used="json"),
]

SignedMoney = Annotated[
    Decimal,
    Field(
        ge=-MAX_MONEY,
        le=MAX_MONEY,
        max_digits=16,
        decimal_places=3,
    ),
    BeforeValidator(_from_bson_decimal),
    PlainSerializer(_as_json_number, return_type=float, when_used="json"),
]


def _round_saved(value: object) -> object:
    value = _from_bson_decimal(value)
    return round_money(value) if isinstance(value, (int, float, Decimal)) else value


# For reading the database: early versions saved discounts with more than three decimals.
SavedSignedMoney = Annotated[SignedMoney, BeforeValidator(_round_saved)]

Rate = Annotated[
    Decimal,
    # Insurance pricing rates also convert currencies, so they may exceed one.
    Field(ge=Decimal("0"), le=MAX_MONEY, max_digits=17, decimal_places=4),
    BeforeValidator(_from_bson_decimal),
    PlainSerializer(_as_json_number, return_type=float, when_used="json"),
]
