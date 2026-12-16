from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, StringConstraints
from sqlalchemy import func, select, update

from app.colors import HexColor
from app.db import DbSession
from app.models import Label, Person

router = APIRouter(prefix="/labels", tags=["labels"])

OTHER = "Other"  # the one label that always exists

LabelName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=30)]


class LabelIn(BaseModel):
    name: LabelName
    color: HexColor


class LabelChanges(BaseModel):
    name: LabelName | None = None
    color: HexColor | None = None


class LabelOut(LabelIn):
    model_config = ConfigDict(from_attributes=True)

    id: int


class LabelWithCount(LabelOut):
    people: int


def get_other_label(session: DbSession) -> Label:
    return session.scalars(select(Label).where(Label.name == OTHER)).one()


def get_label(label_id: int, session: DbSession) -> Label:
    label = session.get(Label, label_id)
    if label is None:
        raise HTTPException(404, "Label not found")
    return label


LabelById = Annotated[Label, Depends(get_label)]


def check_name_is_free(name: str, session: DbSession, label: Label | None = None) -> None:
    existing = session.scalar(select(Label).where(func.lower(Label.name) == name.lower()))
    if existing is not None and existing is not label:
        raise HTTPException(409, "You already have a label with that name.")


def check_color_is_free(color: str, session: DbSession, label: Label | None = None) -> None:
    existing = session.scalar(select(Label).where(Label.color == color))
    if existing is not None and existing is not label:
        raise HTTPException(409, f"{existing.name} already uses that colour.")


@router.get("")
def list_labels(session: DbSession) -> list[LabelWithCount]:
    people = func.count(Person.id)
    rows = session.execute(
        select(Label, people)
        .outerjoin(Person, Person.label_id == Label.id)
        .group_by(Label.id)
        .order_by(Label.name == OTHER, Label.id)
    )
    return [
        LabelWithCount(**LabelOut.model_validate(label).model_dump(), people=count)
        for label, count in rows
    ]


@router.post("", status_code=201, response_model=LabelOut)
def create_label(data: LabelIn, session: DbSession):
    check_name_is_free(data.name, session)
    check_color_is_free(data.color, session)
    label = Label(**data.model_dump())
    session.add(label)
    session.commit()
    return label


@router.patch("/{label_id}", response_model=LabelOut)
def update_label(label: LabelById, changes: LabelChanges, session: DbSession):
    if changes.name is not None and changes.name != label.name:
        if label.name == OTHER:
            raise HTTPException(409, "The Other label cannot be renamed")
        check_name_is_free(changes.name, session, label)
        label.name = changes.name
    if changes.color is not None:
        check_color_is_free(changes.color, session, label)
        label.color = changes.color
    session.commit()
    return label


@router.delete("/{label_id}", status_code=204)
def delete_label(label: LabelById, session: DbSession) -> None:
    if label.name == OTHER:
        raise HTTPException(409, "The Other label cannot be removed")
    other = get_other_label(session)
    session.execute(update(Person).where(Person.label_id == label.id).values(label_id=other.id))
    session.delete(label)
    session.commit()
