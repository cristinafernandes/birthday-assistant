from datetime import date
from typing import Annotated, Any, Self

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError, model_validator
from sqlalchemy import func, select

from app.birthdays import Today, next_birthday
from app.db import DbSession
from app.labels import LabelOut, get_other_label
from app.models import Label, Person

router = APIRouter(prefix="/people", tags=["people"])


class PersonIn(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    birth_day: int = Field(ge=1, le=31)
    birth_month: int = Field(ge=1, le=12)
    birth_year: int | None = Field(default=None, ge=1900, le=9999)
    notes: str | None = None
    label_id: int | None = None  # None means the Other label
    reminder_enabled: bool = True
    reminder_days_before: int = Field(default=1, ge=0, le=30)

    @model_validator(mode="after")
    def check_date(self) -> Self:
        # Without a year, check against a leap year so that Feb 29 is accepted.
        year = 2000 if self.birth_year is None else self.birth_year
        try:
            birth_date = date(year, self.birth_month, self.birth_day)
        except ValueError:
            raise ValueError("This date does not exist")
        if birth_date > date.today():
            raise ValueError("The birth date cannot be in the future")
        return self


class PersonOut(PersonIn):
    id: int
    label_id: int
    label: LabelOut


class UpcomingOut(PersonOut):
    next_birthday: date
    days_until: int
    turning: int | None


def get_person(person_id: int, session: DbSession) -> Person:
    person = session.get(Person, person_id)
    if person is None:
        raise HTTPException(404, "Person not found")
    return person


PersonById = Annotated[Person, Depends(get_person)]


def save(person: Person, data: PersonIn, session: DbSession) -> Person:
    values = data.model_dump()
    if data.label_id is None:
        values["label_id"] = get_other_label(session).id
    elif session.get(Label, data.label_id) is None:
        raise HTTPException(422, "Unknown label")
    for field, value in values.items():
        setattr(person, field, value)
    session.add(person)
    session.commit()
    return person


def check_reminders_after(tasks: BackgroundTasks, today: Today) -> None:
    """A reminder that is already due goes out now rather than the next morning."""
    from app import reminders  # here, as reminders builds on this module

    tasks.add_task(reminders.check, today)


AfterChange = Depends(check_reminders_after)


@router.post("", status_code=201, response_model=PersonOut, dependencies=[AfterChange])
def create_person(data: PersonIn, session: DbSession):
    return save(Person(), data, session)


@router.get("", response_model=list[PersonOut])
def list_people(session: DbSession):
    return session.scalars(select(Person).order_by(func.lower(Person.name))).all()


@router.get("/upcoming")
def list_upcoming(
    session: DbSession, today: Today, days: Annotated[int, Query(ge=0, le=366)] = 30
) -> list[UpcomingOut]:
    upcoming = []
    for person in session.scalars(select(Person)):
        birthday = next_birthday(person.birth_day, person.birth_month, today)
        days_until = (birthday - today).days
        if days_until <= days:
            upcoming.append(
                UpcomingOut(
                    **PersonOut.model_validate(person).model_dump(),
                    next_birthday=birthday,
                    days_until=days_until,
                    turning=person.birth_year and birthday.year - person.birth_year,
                )
            )
    return sorted(upcoming, key=lambda person: (person.days_until, person.name.lower()))


@router.get("/{person_id}", response_model=PersonOut)
def read_person(person: PersonById):
    return person


@router.patch("/{person_id}", response_model=PersonOut, dependencies=[AfterChange])
def update_person(person: PersonById, changes: dict[str, Any], session: DbSession):
    current = PersonIn.model_validate(person).model_dump()
    try:
        updated = PersonIn.model_validate({**current, **changes})
    except ValidationError as error:
        raise RequestValidationError(error.errors())
    return save(person, updated, session)


@router.delete("/{person_id}", status_code=204)
def delete_person(person: PersonById, session: DbSession) -> None:
    session.delete(person)
    session.commit()
