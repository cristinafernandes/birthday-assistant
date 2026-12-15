from datetime import date


def long_date(day: date) -> str:
    """date(2026, 5, 12) -> "Tuesday 12 May", as in the app."""
    return f"{day:%A} {day.day} {day:%B}"
