import re

from bson import Decimal128


def contains(text: str) -> dict[str, str]:
    """Match text anywhere in a field, so signs such as ( or * are searched as typed."""
    return {"$regex": re.escape(text), "$options": "i"}


def equals_number(value: float) -> dict[str, list]:
    """Match an exact price or rate. The database does not treat 0.85 stored as money as equal to a plain 0.85."""
    return {"$in": [value, Decimal128(str(value))]}
