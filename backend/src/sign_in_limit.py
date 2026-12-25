from math import ceil
from time import monotonic

from fastapi import HTTPException, Request

MAX_TRIES = 5
BLOCK_SECONDS = 5 * 60

Key = tuple[str, str]
# Tries that did not succeed and the time of the last one, oldest first.
_tries: dict[Key, tuple[int, float]] = {}


def _address(request: Request) -> str:
    # Azure adds the real address last. Anything before it can be made up by the sender.
    forwarded = request.headers.getlist("x-forwarded-for")
    address = ",".join(forwarded).split(",")[-1].strip()
    if not address:
        return request.client.host if request.client else ""
    if address.startswith("["):
        return address[1:].split("]")[0]
    return address.split(":")[0] if address.count(":") == 1 else address


def start_try(request: Request, username: str) -> Key:
    """Count a try before the password is checked, so many at once cannot slip through.

    The address is part of the key, so nobody can block a staff member from elsewhere.
    """
    now = monotonic()
    while _tries:
        oldest = next(iter(_tries))
        if now - _tries[oldest][1] < BLOCK_SECONDS:
            break
        del _tries[oldest]

    key = (username.lower()[:100], _address(request)[:100])
    count, last = _tries.get(key, (0, now))
    if count >= MAX_TRIES:
        minutes = ceil((last + BLOCK_SECONDS - now) / 60)
        raise HTTPException(
            status_code=429,
            detail=f"Too many wrong tries. Please wait {minutes} minute{'' if minutes == 1 else 's'} and try again.",
        )
    _tries.pop(key, None)
    _tries[key] = (count + 1, now)
    return key


def forget_tries(key: Key) -> None:
    """The sign-in worked."""
    _tries.pop(key, None)


def undo_try(key: Key) -> None:
    """The check itself failed, for example because the database was down."""
    if key in _tries:
        count, last = _tries[key]
        _tries[key] = (count - 1, last)
