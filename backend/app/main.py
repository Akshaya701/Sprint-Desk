import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routes import router
from app.seed import initialize_database
from app.services.jobs import run_worker

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    initialize_database()
    stop_event = None
    worker_task = None
    if settings.background_worker_enabled:
        stop_event = asyncio.Event()
        worker_task = asyncio.create_task(run_worker(stop_event), name="sprint-desk-worker")
        app.state.worker_task = worker_task
        app.state.worker_stop_event = stop_event
    yield
    if stop_event and worker_task:
        stop_event.set()
        try:
            await asyncio.wait_for(worker_task, timeout=5)
        except TimeoutError:
            worker_task.cancel()


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="A small-team agile workspace with projects, user stories, tasks and persistent reminders.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    return response


app.include_router(router)


@app.get("/", tags=["System"])
def root():
    return {"message": "Sprint Desk API is running.", "docs": "/docs", "health": "/api/v1/health"}
