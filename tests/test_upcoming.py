import pytest


def upcoming(client, **params):
    response = client.get("/api/people/upcoming", params=params)
    assert response.status_code == 200, response.text
    return response.json()


def test_upcoming_gives_the_date_days_until_and_age(client, add_person, set_today):
    set_today(2026, 5, 10)
    person = add_person("Ana", 12, 5, 1990)

    assert upcoming(client) == [{**person, "next_birthday": "2026-05-12", "days_until": 2, "turning": 36}]


def test_age_is_unknown_without_a_year(client, add_person, set_today):
    set_today(2026, 5, 10)
    add_person("Ana", 12, 5)

    assert upcoming(client)[0]["turning"] is None


def test_soonest_first_across_the_year_boundary(client, add_person, set_today):
    set_today(2026, 12, 20)
    add_person("January", 5, 1, 2000)
    add_person("December", 28, 12, 2000)
    add_person("Today", 20, 12, 2000)

    result = [(p["name"], p["next_birthday"], p["days_until"], p["turning"]) for p in upcoming(client)]

    assert result == [
        ("Today", "2026-12-20", 0, 26),
        ("December", "2026-12-28", 8, 26),
        ("January", "2027-01-05", 16, 27),
    ]


def test_same_day_birthdays_are_sorted_by_name(client, add_person, set_today):
    set_today(2026, 5, 10)
    add_person("bruno", 12, 5)
    add_person("Ana", 12, 5)

    assert [p["name"] for p in upcoming(client)] == ["Ana", "bruno"]


def test_yesterdays_birthday_is_a_year_away(client, add_person, set_today):
    set_today(2026, 5, 10)
    add_person("Ana", 9, 5, 1990)

    assert upcoming(client) == []
    [person] = upcoming(client, days=366)
    assert (person["next_birthday"], person["days_until"], person["turning"]) == ("2027-05-09", 364, 37)


def test_days_limit_is_inclusive_and_defaults_to_30(client, add_person, set_today):
    set_today(2026, 5, 1)
    add_person("In 30 days", 31, 5)
    add_person("In 31 days", 1, 6)

    assert [p["name"] for p in upcoming(client)] == ["In 30 days"]
    assert [p["name"] for p in upcoming(client, days=31)] == ["In 30 days", "In 31 days"]


@pytest.mark.parametrize(
    ("today", "expected"),
    [
        ((2027, 2, 20), "2027-02-28"),  # non-leap year
        ((2028, 2, 20), "2028-02-29"),  # leap year
        ((2028, 2, 29), "2028-02-29"),  # on the day
        ((2027, 3, 1), "2028-02-29"),  # rolls over into a leap year
        ((2028, 3, 1), "2029-02-28"),  # rolls over into a non-leap year
    ],
)
def test_feb_29_birthdays(client, add_person, set_today, today, expected):
    add_person("Ana", 29, 2, 2000)
    set_today(*today)

    assert upcoming(client, days=366)[0]["next_birthday"] == expected


@pytest.mark.parametrize("days", [-1, 367, "soon"])
def test_invalid_days_are_rejected(client, days):
    assert client.get("/api/people/upcoming", params={"days": days}).status_code == 422
