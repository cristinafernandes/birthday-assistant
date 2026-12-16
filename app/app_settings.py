"""Settings the user changes in the app, stored in the database (unlike .env, which is for setup)."""

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db import DbSession
from app.models import Setting

router = APIRouter(prefix="/settings", tags=["settings"])

DEFAULTS = {
    "chat_history_days": "30",
    "reminder_time": "09:00",  # 24-hour clock, the server's time zone
}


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


Days = Annotated[int, Field(ge=1, le=365)]
Time = Annotated[str, Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]


class AppSettings(BaseModel):
    chat_history_days: Days
    reminder_time: Time


class SettingsChanges(BaseModel):
    chat_history_days: Days | None = None
    reminder_time: Time | None = None


@router.get("")
def read_settings(session: DbSession) -> AppSettings:
    return AppSettings(
        chat_history_days=int(get(session, "chat_history_days")),
        reminder_time=get(session, "reminder_time"),
    )


@router.patch("")
def update_settings(changes: SettingsChanges, session: DbSession) -> AppSettings:
    """Changes only the settings sent."""
    from app import reminders  # here, as reminders builds on this module

    if changes.chat_history_days is not None:
        put(session, "chat_history_days", str(changes.chat_history_days))
    if changes.reminder_time is not None:
        put(session, "reminder_time", changes.reminder_time)
        reminders.reschedule(changes.reminder_time)
    return read_settings(session)
