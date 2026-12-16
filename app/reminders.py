"""Reminders: checked every day at the set time, when the app starts, and after a birthday is added or changed.

The morning job also tidies the chat history (see `daily`)."""

import logging
import threading
from datetime import date, timedelta

from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import APIRouter
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import push
from app.birthdays import Today, next_birthday
from app.db import DbSession, engine
from app.dates import long_date
from app.models import Person
from app.people import PersonOut, UpcomingOut

log = logging.getLogger(__name__)

router = APIRouter(prefix="/reminders", tags=["reminders"])

checking = threading.Lock()  # the morning check and a check after saving must not overlap


def window(person: Person, today: date) -> tuple[date, date] | None:
    """From the day the reminder is due until the birthday, if today falls in it."""
    if not person.reminder_enabled:
        return None
    birthday = next_birthday(person.birth_day, person.birth_month, today)
    starts = birthday - timedelta(days=person.reminder_days_before)
    return (starts, birthday) if starts <= today else None


def upcoming(person: Person, today: date) -> UpcomingOut:
    birthday = next_birthday(person.birth_day, person.birth_month, today)
    return UpcomingOut(
        **PersonOut.model_validate(person).model_dump(),
        next_birthday=birthday,
        days_until=(birthday - today).days,
        turning=person.birth_year and birthday.year - person.birth_year,
    )


@router.get("/today")
def reminders_today(session: DbSession, today: Today) -> list[UpcomingOut]:
    """Everyone whose reminder applies today, soonest birthday first."""
    due = [upcoming(person, today) for person in session.scalars(select(Person)) if window(person, today)]
    return sorted(due, key=lambda person: (person.days_until, person.name.lower()))


def message(person: UpcomingOut) -> tuple[str, str]:
    when = {0: "today", 1: "tomorrow"}.get(person.days_until, f"in {person.days_until} days")
    on = long_date(person.next_birthday)
    body = f"Turns {person.turning} on {on}." if person.turning else f"On {on}."
    return f"{person.name}'s birthday is {when}", body


def check(today: date | None = None) -> None:
    """Sends each due reminder once per birthday. Safe to run as often as wanted."""
    today = today or date.today()
    with checking, Session(engine) as session:
        for person in session.scalars(select(Person)).all():
            span = window(person, today)
            already_sent = span and person.last_reminded_on and person.last_reminded_on >= span[0]
            if not span or already_sent:
                continue
            title, body = message(upcoming(person, today))
            if push.send(session, title, body, tag=f"birthday-{person.id}"):
                person.last_reminded_on = today
                session.commit()


def daily() -> None:
    """The morning job: send due reminders and delete chat messages older than the setting."""
    from app.chat import delete_old_messages

    check()
    delete_old_messages()


scheduler: BackgroundScheduler | None = None  # while the app runs


def reminder_time() -> tuple[int, int]:
    from app import app_settings  # here, as app_settings uses this module

    with Session(engine) as session:
        hour, minute = app_settings.get(session, "reminder_time").split(":")
    return int(hour), int(minute)


def start_scheduler() -> BackgroundScheduler:
    global scheduler
    hour, minute = reminder_time()
    scheduler = BackgroundScheduler()
    # If the computer is asleep at that time, the job runs once when it wakes.
    scheduler.add_job(
        daily, "cron", id="daily", hour=hour, minute=minute, misfire_grace_time=None, coalesce=True
    )
    scheduler.add_job(daily)  # once now, to catch up on anything missed while the app was off
    scheduler.start()
    return scheduler


def reschedule(time: str) -> None:
    """Moves the morning job to a new time, from the next day it comes round."""
    if scheduler is None:
        return
    hour, minute = time.split(":")
    scheduler.reschedule_job("daily", trigger="cron", hour=int(hour), minute=int(minute))
