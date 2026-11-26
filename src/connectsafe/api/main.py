"""FastAPI main application entrypoint."""

from __future__ import annotations

import time
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from connectsafe.api.routes_buffer import router as buffer_router
from connectsafe.api.routes_chat import router as chat_router
from connectsafe.api.routes_flights import router as flights_router
from connectsafe.api.routes_policy import router as policy_router
from connectsafe.api.routes_rank import router as rank_router
from connectsafe.logging_setup import logger, setup_logging

setup_logging()

app = FastAPI(
    title="ConnectSafe API",
    description="Calibrated flight connection layover buffer prediction for separate tickets.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_latency_and_logging(request: Request, call_next):
    start = time.time()
    try:
        response = await call_next(request)
        latency_ms = int((time.time() - start) * 1000)
        logger.info(
            f"{request.method} {request.url.path} returned {response.status_code} in {latency_ms}ms"
        )
        response.headers["X-Process-Time-Ms"] = str(latency_ms)
        return response
    except Exception as exc:
        latency_ms = int((time.time() - start) * 1000)
        logger.error(f"{request.method} {request.url.path} failed with {exc} in {latency_ms}ms")
        return JSONResponse(
            status_code=500,
            content={"error": {"code": "INTERNAL_SERVER_ERROR", "message": str(exc)}},
        )


app.include_router(buffer_router)
app.include_router(rank_router)
app.include_router(flights_router)
app.include_router(policy_router)
app.include_router(chat_router)

static_dir = Path("static")
if static_dir.exists():
    app.mount("/ui", StaticFiles(directory="static", html=True), name="static")


@app.get("/", include_in_schema=False)
def root():
    return RedirectResponse(url="/ui")
