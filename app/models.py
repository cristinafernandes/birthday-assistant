from datetime import date, datetime

from sqlalchemy import DateTime, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Person(Base):
    __tablename__ = "person"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    birth_day: Mapped[int]
    birth_month: Mapped[int]
    birth_year: Mapped[int | None]
    notes: Mapped[str | None]
    reminder_enabled: Mapped[bool]
    reminder_days_before: Mapped[int]
    last_reminded_on: Mapped[date | None]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
