from datetime import date, datetime

from sqlalchemy import DateTime, ForeignKey, Index, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class ChatMessage(Base):
    __tablename__ = "chat_message"
    __table_args__ = (Index("chat_message_created_at", "created_at"),)  # history is read by date

    id: Mapped[int] = mapped_column(primary_key=True)
    role: Mapped[str]  # "user" or "assistant"
    content: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Setting(Base):
    __tablename__ = "setting"

    name: Mapped[str] = mapped_column(primary_key=True)
    value: Mapped[str]


class PushSubscription(Base):
    __tablename__ = "push_subscription"

    id: Mapped[int] = mapped_column(primary_key=True)
    endpoint: Mapped[str] = mapped_column(unique=True)
    p256dh: Mapped[str]
    auth: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Color(Base):
    __tablename__ = "color"

    id: Mapped[int] = mapped_column(primary_key=True)
    hex: Mapped[str] = mapped_column(unique=True)


class Label(Base):
    __tablename__ = "label"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(unique=True)
    color: Mapped[str]


class Person(Base):
    __tablename__ = "person"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    birth_day: Mapped[int]
    birth_month: Mapped[int]
    birth_year: Mapped[int | None]
    notes: Mapped[str | None]
    label_id: Mapped[int] = mapped_column(ForeignKey("label.id"))
    reminder_enabled: Mapped[bool]
    reminder_days_before: Mapped[int]
    last_reminded_on: Mapped[date | None]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    label: Mapped[Label] = relationship(lazy="joined")
