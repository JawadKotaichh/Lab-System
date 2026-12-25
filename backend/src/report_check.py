"""The code inside the QR code of a result report or an invoice.

It holds the visit's id and a signature that only this server can make, so nobody can
make one up and nothing extra is saved. Changing REPORT_CHECK_SECRET stops the codes on
every PDF already given out from working.
"""

import hmac
from base64 import urlsafe_b64decode, urlsafe_b64encode
from hashlib import sha256
from typing import Literal, get_args

from beanie import PydanticObjectId

from .settings import settings

# Part of the signature, so the code of a result never passes for an invoice.
Kind = Literal["result", "invoice"]

# The first letters of a code are the visit's id.
ID_LENGTH = 16
ID_BYTES = 12
SIGNATURE_BYTES = 10


def make_report_code(kind: Kind, visit_id: PydanticObjectId) -> str | None:
    """None when the secret is not set. PDFs then have no QR code."""
    if settings.REPORT_CHECK_SECRET is None:
        return None
    secret = settings.REPORT_CHECK_SECRET.get_secret_value().encode()
    signature = hmac.new(secret, f"{kind}-check:".encode() + visit_id.binary, sha256).digest()
    return urlsafe_b64encode(visit_id.binary + signature[:SIGNATURE_BYTES]).decode().rstrip("=")


def read_report_code(code: str) -> tuple[Kind, PydanticObjectId] | None:
    """What the code is for and the visit's id, or None when this server did not make it."""
    try:
        id_bytes = urlsafe_b64decode(code[:ID_LENGTH])
    except ValueError:
        return None
    # Unknown letters are skipped and short codes are allowed when decoding.
    if len(id_bytes) != ID_BYTES:
        return None
    visit_id = PydanticObjectId(id_bytes)
    for kind in get_args(Kind):
        expected = make_report_code(kind, visit_id)
        if expected is not None and hmac.compare_digest(expected.encode(), code.encode()):
            return kind, visit_id
    return None
