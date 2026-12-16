from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, StringConstraints
from sqlalchemy import select

from app.db import DbSession
from app.models import Color

router = APIRouter(prefix="/colors", tags=["colors"])

HexColor = Annotated[str, StringConstraints(to_lower=True, pattern=r"^#[0-9a-fA-F]{6}$")]


class ColorIn(BaseModel):
    hex: HexColor


class ColorOut(ColorIn):
    model_config = ConfigDict(from_attributes=True)

    id: int


def get_color(color_id: int, session: DbSession) -> Color:
    color = session.get(Color, color_id)
    if color is None:
        raise HTTPException(404, "Colour not found")
    return color


@router.get("", response_model=list[ColorOut])
def list_colors(session: DbSession):
    return session.scalars(select(Color).order_by(Color.id)).all()


@router.post("", status_code=201, response_model=ColorOut)
def add_color(data: ColorIn, session: DbSession):
    if session.scalar(select(Color).where(Color.hex == data.hex)):
        raise HTTPException(409, "That colour is already in your colours.")
    color = Color(hex=data.hex)
    session.add(color)
    session.commit()
    return color


@router.delete("/{color_id}", status_code=204)
def remove_color(color: Annotated[Color, Depends(get_color)], session: DbSession) -> None:
    """Labels that use the colour keep it; it is just no longer offered."""
    session.delete(color)
    session.commit()
