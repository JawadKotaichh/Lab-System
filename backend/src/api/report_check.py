"""Tells anyone who scans the QR code of a report or an invoice whether the lab issued it.

This is open to everyone, so it must never return results, prices, full names or birth dates.
"""

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel

from ..models import Invoice as DBInvoice
from ..models import Patient as DBPatient
from ..models import Visit as DBVisit
from ..report_check import Kind, read_report_code
from ..sign_in_limit import forget_tries, start_try

router = APIRouter(prefix="/public", tags=["public"])


class ReportCheck(BaseModel):
    kind: Kind
    initials: str
    # The report date of a result, or the visit date of an invoice, as printed on the PDF.
    date: str
    invoice_number: int | None = None


def _initials(name: str) -> str:
    letters = (next((char for char in word if char.isalpha()), "") for word in name.split())
    return " ".join(f"{letter.upper()}." for letter in letters if letter)


@router.get("/report-check/{code}", response_model=ReportCheck)
async def check_report(code: str, request: Request, response: Response):
    no_copies = {"Cache-Control": "no-store"}
    response.headers.update(no_copies)
    not_found = HTTPException(404, "We could not find this document", headers=no_copies)

    this_try = start_try(request, "report check")
    found = read_report_code(code)
    if found is None:
        raise not_found
    kind, visit_id = found
    # The code is real, so what follows is not a guess.
    forget_tries(this_try)

    visit = await DBVisit.get(visit_id)
    if visit is None:
        raise not_found
    patient = await DBPatient.get(visit.patient_id)
    if patient is None:
        raise not_found
    if kind == "result":
        return ReportCheck(
            kind=kind, initials=_initials(patient.name),
            date=visit.report_date.strftime("%Y-%m-%d"),
        )

    invoice = await DBInvoice.find_one(DBInvoice.visit_id == visit_id)
    if invoice is None:
        raise not_found
    return ReportCheck(
        kind=kind, initials=_initials(patient.name),
        date=visit.visit_date.strftime("%Y-%m-%d"),
        invoice_number=invoice.invoice_number,
    )
