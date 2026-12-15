"""Settings the user changes in the app, stored in the database (unlike .env, which is for setup)."""

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db import DbSession
from app.models import Setting

router = APIRouter(prefix="/settings", tags=["settings"])

DEFAULTS = {"chat_history_days": "30"}


def get(session: Session, name: str) -> str | None:
    setting = session.get(Setting, name)
    return setting.value if setting else DEFAULTS.get(name)


def put(session: Session, name: str, value: str) -> None:
    session.merge(Setting(name=name, value=value))
    session.commit()


def conversation_started_at(session: Session) -> datetime | None:
    """When "New conversation" was last tapped. Older messages are not sent to the assistant."""
    value = get(session, "conversation_started_at")
    return datetime.fromisoformat(value) if value else None


class AppSettings(BaseModel):
    chat_history_days: Annotated[int, Field(ge=1, le=365)]


@router.get("")
def read_settings(session: DbSession) -> AppSettings:
    return AppSettings(chat_history_days=int(get(session, "chat_history_days")))


@router.patch("")
def update_settings(changes: AppSettings, session: DbSession) -> AppSettings:
    put(session, "chat_history_days", str(changes.chat_history_days))
    return read_settings(session)
