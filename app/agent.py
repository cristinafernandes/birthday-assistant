"""The assistant: a language model that answers by choosing among a few actions on the database."""

import json
import unicodedata
from datetime import date
from typing import Any

import httpx2
from openai import OpenAI
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.birthdays import next_birthday
from app.config import settings
from app.labels import OTHER
from app.models import Label, Person
from app.people import PersonIn, save

MAX_STEPS = 8  # model calls per message, so a confused model cannot loop forever

GAVE_UP = "Sorry, I could not finish that. Please try again, perhaps in simpler words."

# Ask OpenRouter to use only providers that do not store or train on the data.
PRIVACY = {"provider": {"data_collection": "deny"}}

PERSON_FIELDS = {
    "name": {"type": "string"},
    "birth_day": {"type": "integer", "minimum": 1, "maximum": 31},
    "birth_month": {"type": "integer", "minimum": 1, "maximum": 12},
    "birth_year": {"type": ["integer", "null"], "description": "Only if the user said it."},
    "label": {"type": "string", "description": "One of the user's labels."},
    "notes": {"type": ["string", "null"]},
}


def tool(name: str, description: str, properties: dict, required: list[str]) -> dict:
    return {
        "type": "function",
        "function": {
            "name": name,
            "description": description,
            "parameters": {"type": "object", "properties": properties, "required": required},
        },
    }


TOOLS = [
    tool(
        "find_people",
        "Find saved people by name, ignoring case and accents. Leave the name empty to get everyone.",
        {"name": {"type": "string"}},
        [],
    ),
    tool(
        "list_upcoming",
        "Birthdays in the next number of days, soonest first.",
        {"days": {"type": "integer", "minimum": 0, "maximum": 366}},
        ["days"],
    ),
    tool("add_person", "Save a new person's birthday.", PERSON_FIELDS, ["name", "birth_day", "birth_month"]),
    tool(
        "update_person",
        "Change a saved person. Only send the fields that change.",
        {"id": {"type": "integer"}, **PERSON_FIELDS},
        ["id"],
    ),
    tool(
        "delete_person",
        "Delete a saved person for good. Only use it after the user has confirmed in their latest message.",
        {"id": {"type": "integer"}},
        ["id"],
    ),
]

SYSTEM_PROMPT = """You are the assistant in a personal birthdays app. You help the user save people's \
birthdays and answer questions about them, using the tools. Today is {today}.

The user's labels are: {labels}. If no label is given, use {other}.

- Look people up before answering questions about them, and before changing or deleting them.
- If a request is unclear, or several people match, ask a short question instead of guessing.
- Before deleting anyone, ask the user to confirm, naming the person. Only delete once they say yes.
- Never invent a birth year. Leave it out if the user did not say it.
- Reply in the user's language, in one or two short sentences of plain text, without markdown.
- Write dates like "12 May"."""


def simplify(text: str) -> str:
    """Lower case without accents, so "joao" matches "João"."""
    return "".join(
        c for c in unicodedata.normalize("NFD", text.lower()) if unicodedata.category(c) != "Mn"
    )


def explain(error: dict) -> str:
    """A validation error as text the model can act on, such as "birth_day: Field required"."""
    message = error["msg"].removeprefix("Value error, ")
    field = ".".join(str(part) for part in error["loc"])
    return f"{field}: {message}" if field else message


class Tools:
    def __init__(self, session: Session, today: date):
        self.session = session
        self.today = today

    def describe(self, person: Person) -> dict[str, Any]:
        birthday = next_birthday(person.birth_day, person.birth_month, self.today)
        return {
            "id": person.id,
            "name": person.name,
            "birth_day": person.birth_day,
            "birth_month": person.birth_month,
            "birth_year": person.birth_year,
            "label": person.label.name,
            "notes": person.notes,
            "next_birthday": birthday.isoformat(),
            "days_until": (birthday - self.today).days,
            "turning": person.birth_year and birthday.year - person.birth_year,
        }

    def label_id(self, name: str | None) -> int | None:
        if name is None:
            return None
        labels = self.session.scalars(select(Label)).all()
        for label in labels:
            if simplify(label.name) == simplify(name):
                return label.id
        names = ", ".join(label.name for label in labels)
        raise ValueError(f'There is no label "{name}". The labels are: {names}.')

    def person_data(self, values: dict[str, Any]) -> PersonIn:
        label = values.pop("label", None)
        return PersonIn(**values, label_id=self.label_id(label))

    def find_people(self, name: str = "") -> list[dict]:
        people = self.session.scalars(select(Person).order_by(Person.name)).all()
        return [self.describe(p) for p in people if simplify(name.strip()) in simplify(p.name)]

    def list_upcoming(self, days: int) -> list[dict]:
        people = [self.describe(p) for p in self.session.scalars(select(Person))]
        upcoming = [p for p in people if p["days_until"] <= days]
        return sorted(upcoming, key=lambda p: (p["days_until"], p["name"]))

    def add_person(self, **values: Any) -> dict:
        return self.describe(save(Person(), self.person_data(values), self.session))

    def update_person(self, id: int, **changes: Any) -> dict:
        person = self.get(id)
        current = PersonIn.model_validate(person).model_dump(exclude={"label_id"})
        label = changes.pop("label", person.label.name)
        data = self.person_data({**current, **changes, "label": label})
        return self.describe(save(person, data, self.session))

    def delete_person(self, id: int) -> dict:
        person = self.get(id)
        self.session.delete(person)
        self.session.commit()
        return {"deleted": person.name}

    def get(self, id: int) -> Person:
        person = self.session.get(Person, id)
        if person is None:
            raise ValueError(f"Nobody has the id {id}.")
        return person

    def run(self, name: str, arguments: str) -> str:
        """Runs one tool call. Mistakes go back to the model as text, so it can explain or retry."""
        try:
            result = getattr(self, name)(**json.loads(arguments or "{}"))
        except ValidationError as error:
            self.session.rollback()
            result = {"error": "; ".join(explain(e) for e in error.errors())}
        except (ValueError, TypeError, AttributeError) as error:
            self.session.rollback()
            result = {"error": str(error)}
        return json.dumps(result, ensure_ascii=False)


def llm_client(http_client: httpx2.Client | None = None) -> OpenAI:
    """`http_client` lets tests answer in place of OpenRouter."""
    return OpenAI(
        api_key=settings.openrouter_api_key,
        base_url=settings.openrouter_base_url,
        timeout=60,
        http_client=http_client,
    )


def reply(history: list[dict[str, str]], session: Session, today: date, client: OpenAI) -> str:
    """Answers the last message in `history`, changing the database if asked to."""
    tools = Tools(session, today)
    labels = ", ".join(session.scalars(select(Label.name).order_by(Label.id)))
    system = SYSTEM_PROMPT.format(today=today.strftime("%A %d %B %Y"), labels=labels, other=OTHER)
    messages: list[dict[str, Any]] = [{"role": "system", "content": system}, *history]

    for _ in range(MAX_STEPS):
        response = client.chat.completions.create(
            model=settings.openrouter_model, messages=messages, tools=TOOLS, extra_body=PRIVACY
        )
        message = response.choices[0].message
        if not message.tool_calls:
            return (message.content or "").strip() or GAVE_UP
        messages.append(message.model_dump(include={"role", "content", "tool_calls"}))
        for call in message.tool_calls:
            result = tools.run(call.function.name, call.function.arguments)
            messages.append({"role": "tool", "tool_call_id": call.id, "content": result})
    return GAVE_UP
