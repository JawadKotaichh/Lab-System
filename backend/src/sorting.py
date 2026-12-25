from datetime import datetime
from decimal import Decimal
from typing import Any, Mapping

from bson import Decimal128


def _sort_key(value: Any) -> tuple:
    if isinstance(value, Decimal128):
        value = value.to_decimal()
    if isinstance(value, (int, float, Decimal)):
        return 0, Decimal(str(value))
    if isinstance(value, datetime):
        return 1, value
    return 2, str(value).strip().casefold()


async def sorted_page(
    model,
    filters: dict[str, Any],
    field: str | None,
    descending: bool,
    offset: int,
    limit: int,
    names: Mapping[str, str] | None = None,
) -> list:
    """One page of a list that is sorted as a whole.

    The live database sorts only by indexed fields and puts capital letters first,
    so this reads one field of every match and sorts here. Equal rows keep the newest first.
    names gives the text to sort by when the field holds the id of another record.
    """
    if field is None:
        return await model.find(filters).sort("_id").skip(offset).limit(limit).to_list()

    rows = await model.get_motor_collection().find(filters, {field: 1}).to_list(None)
    rows.sort(key=lambda row: row["_id"], reverse=True)
    filled, empty = [], []
    for row in rows:
        value = row.get(field)
        if names is not None:
            value = names.get(str(value))
        (empty if value is None else filled).append((value, row["_id"]))
    filled.sort(key=lambda item: _sort_key(item[0]), reverse=descending)

    ids = [row_id for _, row_id in (filled + empty)[offset:offset + limit]]
    found = {item.id: item for item in await model.find({"_id": {"$in": ids}}).to_list()}
    return [found[row_id] for row_id in ids if row_id in found]
