from fastapi import APIRouter, Depends, FastAPI
from sqlalchemy import text

from app import chat, colors, labels, people
from app.auth import require_passcode
from app.db import DbSession

app = FastAPI(title="Birthdays")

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

app.include_router(public)
app.include_router(private)
