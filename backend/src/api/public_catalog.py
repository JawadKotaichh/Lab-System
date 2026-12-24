"""Names of the lab's tests and panels for the public home page.

This is open to everyone, so it must never return prices, NSSF codes or normal values.
"""

import asyncio

from beanie import PydanticObjectId
from fastapi import APIRouter, Response
from pydantic import BaseModel, Field

from ..models import lab_panel as DBLab_panel
from ..models import lab_test_type as DBLab_test_type

router = APIRouter(prefix="/public", tags=["public"])


class TestName(BaseModel):
    id: PydanticObjectId = Field(alias="_id")
    name: str
    arabic_name: str = ""
    search_words: str = ""
    show_on_home_page: bool = True


class PanelName(BaseModel):
    panel_name: str
    arabic_name: str = ""
    search_words: str = ""
    list_of_test_type_ids: list[PydanticObjectId]


class PublicTest(BaseModel):
    name: str
    arabic_name: str
    search_words: str


class PublicPanel(PublicTest):
    tests: list[str]


class PublicCatalog(BaseModel):
    tests: list[PublicTest]
    panels: list[PublicPanel]


@router.get("/lab_catalog", response_model=PublicCatalog)
async def get_public_lab_catalog(response: Response):
    tests, panels = await asyncio.gather(
        DBLab_test_type.find_all(projection_model=TestName).to_list(),
        DBLab_panel.find_all(projection_model=PanelName).to_list(),
    )
    test_names = {test.id: test.name for test in tests}

    response.headers["Cache-Control"] = "public, max-age=300"
    return PublicCatalog(
        tests=[
            PublicTest(name=test.name, arabic_name=test.arabic_name, search_words=test.search_words)
            for test in tests
            if test.show_on_home_page
        ],
        panels=[
            PublicPanel(
                name=panel.panel_name,
                arabic_name=panel.arabic_name,
                search_words=panel.search_words,
                tests=[test_names[test_id] for test_id in panel.list_of_test_type_ids if test_id in test_names],
            )
            for panel in panels
        ],
    )
