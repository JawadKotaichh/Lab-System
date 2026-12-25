import uvicorn
import asyncio
from fastapi import Depends, FastAPI
from .db import init_db
from .api.patients import router as patients_router
from .api.visits import router as visits_router
from .api.visit_editor import router as visit_editor_router
from .api.lab_test_results import router as lab_test_results_router
from .api.lab_test_type import router as lab_test_type_router
from .api.lab_test_category import router as lab_test_category_router
from .api.insurance_company import router as insurance_comapny_router
from .api.lab_panel import router as lab_panel_router
from .api.Invoice import router as invoice_router
from .api.branding_router import router as branding_router
from .api.public_catalog import router as public_catalog_router
from .api.report_check import router as report_check_router
from .api.result_suggestions import router as result_suggestions_router
from .api.users import router as users_router
from .api.auth import router as authentication_router
from .api.financial_transaction import router as financial_transaction_router
from .api.statistics import router as statistics_router
from .api.deps import get_current_principal, refuse_other_websites
from .settings import settings
from fastapi_pagination import add_pagination
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="Lab System API",
    dependencies=[Depends(refuse_other_websites)],
)
add_pagination(app)

protected_dependencies = [Depends(get_current_principal)]

app.include_router(patients_router, dependencies=protected_dependencies)
app.include_router(visits_router, dependencies=protected_dependencies)
app.include_router(visit_editor_router, dependencies=protected_dependencies)
app.include_router(lab_test_type_router, dependencies=protected_dependencies)
app.include_router(lab_test_results_router, dependencies=protected_dependencies)
app.include_router(insurance_comapny_router, dependencies=protected_dependencies)
app.include_router(lab_test_category_router, dependencies=protected_dependencies)
app.include_router(lab_panel_router, dependencies=protected_dependencies)
app.include_router(invoice_router, dependencies=protected_dependencies)
app.include_router(branding_router)
app.include_router(public_catalog_router)
app.include_router(report_check_router)
app.include_router(result_suggestions_router, dependencies=protected_dependencies)
app.include_router(users_router, dependencies=protected_dependencies)
app.include_router(authentication_router)
app.include_router(financial_transaction_router, dependencies=protected_dependencies)
app.include_router(statistics_router, dependencies=protected_dependencies)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_headers=["*"],
    allow_methods=["*"],
    # allow_methods=["GET", "POST", "PUT", "DELETE"],
)


@app.on_event("startup")
async def on_startup():
    await init_db()


@app.get("/health")
def health():
    return {"status": "ok"}


if __name__ == "__main__":
    asyncio.run(on_startup())
    config = uvicorn.Config(app, host="0.0.0.0", port=8000, reload=True)
    server = uvicorn.Server(config)
    asyncio.run(server.serve())
