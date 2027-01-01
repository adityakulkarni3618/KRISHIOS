from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db import Base, engine, get_db
from app.routers import (
    analytics,
    assistant,
    auth,
    calculator,
    crops,
    data_registry,
    disease,
    equipment,
    expenses,
    farms,
    fertilizer,
    institutional,
    insurance,
    iot,
    livestock,
    mapping,
    market,
    market_linkage,
    notifications,
    operations,
    postharvest,
    remote_sensing,
    rural_ops,
    schemes,
    soil,
    weather,
    yield_engine,
)

settings.validate_runtime_security()

app = FastAPI(title=settings.app_name, version="0.2.0")
if settings.run_create_all_on_startup:
    Base.metadata.create_all(engine)

cors_origins = settings.cors_origin_list()
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=cors_origins != ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(farms.router)
app.include_router(mapping.router)
app.include_router(weather.router)
app.include_router(market.router)
app.include_router(calculator.router)
app.include_router(expenses.router)
app.include_router(soil.router)
app.include_router(schemes.router)
app.include_router(disease.router)
app.include_router(crops.router)
app.include_router(fertilizer.router)
app.include_router(insurance.router)
app.include_router(equipment.router)
app.include_router(livestock.router)
app.include_router(remote_sensing.router)
app.include_router(postharvest.router)
app.include_router(assistant.router)
app.include_router(rural_ops.router)
app.include_router(operations.router)
app.include_router(market_linkage.router)
app.include_router(institutional.router)
app.include_router(iot.router)
app.include_router(notifications.router)
app.include_router(yield_engine.router)
app.include_router(analytics.router)
app.include_router(data_registry.router)


@app.get("/health", tags=["system"])
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Database probe failed: {exc}") from exc
    return {
        "status": "ok",
        "db": "ok",
        "app": settings.app_name,
        "environment": settings.environment,
    }
