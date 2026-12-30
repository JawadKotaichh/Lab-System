from typing import Annotated, Optional
from pydantic import ConfigDict, BaseModel, Field

# The place in the result PDF: lower numbers come first.
PdfOrder = Annotated[int, Field(ge=1, le=1_000_000)]



class lab_test_category(BaseModel):
    lab_test_category_name : str = Field(...) 
    pdf_order: Optional[PdfOrder] = None

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        json_schema_extra={
            "example": {
                "lab_test_category_name": "Hematology",
            }
        },
    )


class update_lab_test_category(BaseModel):
    """
    A set of optional updates to be made to a document in the database.
    """
    lab_test_category_name: Optional[str] = None
    pdf_order: Optional[PdfOrder] = None

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        json_schema_extra={
            "example": {
                "lab_test_category_name": "Hematology",
            }
        },
    )
