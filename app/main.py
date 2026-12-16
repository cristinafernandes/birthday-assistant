from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI
from sqlalchemy import text

from app import app_settings, chat, colors, labels, people, push, reminders
from app.auth import require_passcode
from app.config import settings
from app.frontend import add_frontend
from app.db import DbSession



@asynccontextmanager
async def lifespan(app: FastAPI):
    scheduler = reminders.start_scheduler()
    yield
    scheduler.shutdown(wait=False)


app = FastAPI(title="Birthdays", lifespan=lifespan)

public = APIRouter(prefix="/api")
private = APIRouter(prefix="/api", dependencies=[Depends(require_passcode)])


@public.get("/health")
def health(session: DbSession) -> dict[str, str]:
    session.execute(text("SELECT 1"))
    return {"status": "ok"}


private.include_router(chat.router)
private.include_router(colors.router)
private.include_router(labels.router)
private.include_router(people.router)
private.include_router(push.router)
private.include_router(reminders.router)
private.include_router(app_settings.router)

app.include_router(public)
app.include_router(private)
add_frontend(app, Path(settings.frontend_dist))  # last, so the API comes first
