from calendar import isleap
from datetime import date
from typing import Annotated

from fastapi import Depends


def get_today() -> date:
    return date.today()


Today = Annotated[date, Depends(get_today)]


def next_birthday(day: int, month: int, today: date) -> date:
    """The next birthday on or after today. Feb 29 falls on Feb 28 in non-leap years."""

    def birthday_in(year: int) -> date:
        if (day, month) == (29, 2) and not isleap(year):
            return date(year, 2, 28)
        return date(year, month, day)

    this_year = birthday_in(today.year)
    return this_year if this_year >= today else birthday_in(today.year + 1)
