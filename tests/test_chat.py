"""The assistant, with OpenRouter replaced by scripted answers at the HTTP level."""

import io
import json
import wave
from pathlib import Path

import httpx2
import pytest

from sqlalchemy import text as sql

from app import agent
from app.config import settings
from app.db import engine



def text(content: str) -> dict:
    message = {"role": "assistant", "content": content}
    return {"id": "r", "object": "chat.completion", "created": 0, "model": "m",
            "choices": [{"index": 0, "finish_reason": "stop", "message": message}]}


def call(name: str, arguments: dict, id: str = "call_1") -> dict:
    tool_call = {"id": id, "type": "function", "function": {"name": name, "arguments": json.dumps(arguments)}}
    message = {"role": "assistant", "content": None, "tool_calls": [tool_call]}
    return {"id": "r", "object": "chat.completion", "created": 0, "model": "m",
            "choices": [{"index": 0, "finish_reason": "tool_calls", "message": message}]}


class FakeOpenRouter:
    """Plays scripted answers in order and keeps the requests the app sent."""

    def __init__(self):
        self.answers: list[tuple[int, dict]] = []
        self.requests: list[httpx2.Request] = []

    def handle(self, request: httpx2.Request) -> httpx2.Response:
        assert request.url == f"{settings.openrouter_base_url}/chat/completions"
        self.requests.append(request)
        status, body = self.answers.pop(0)
        return httpx2.Response(status, json=body)


@pytest.fixture
def llm(monkeypatch):
    fake = FakeOpenRouter()
    real_client = agent.llm_client
    transport = httpx2.MockTransport(fake.handle)
    monkeypatch.setattr(agent, "llm_client", lambda: real_client(httpx2.Client(transport=transport)))

    def script(*answers: dict, status: int = 200) -> FakeOpenRouter:
        fake.answers = [(status, answer) for answer in answers]
        return fake

    return script


def sent(route: FakeOpenRouter, n: int = -1) -> dict:
    return json.loads(route.requests[n].content)


def tool_result(route, n: int) -> dict:
    """What the app told the model after the tool call that answer n-1 asked for."""
    return json.loads(sent(route, n)["messages"][-1]["content"])


def ask(client, message: str):
    return client.post("/api/chat", json={"message": message})


def keep(*messages: tuple[str, str], hours_ago: float = 0):
    """Puts earlier messages in the history, as (role, content), oldest first."""
    with engine.begin() as connection:
        for n, (role, content) in enumerate(messages):
            connection.execute(
                sql(
                    "INSERT INTO chat_message (role, content, created_at) "
                    "VALUES (:role, :content, now() - make_interval(secs => :seconds))"
                ),
                {"role": role, "content": content, "seconds": hours_ago * 3600 + len(messages) - n},
            )


def history(client) -> list[tuple[str, str]]:
    return [(m["role"], m["content"]) for m in client.get("/api/chat/history").json()["messages"]]


def test_a_plain_answer_is_passed_on(client, llm):
    llm(text("Hello! How can I help?"))

    response = ask(client, "Hi")

    assert response.status_code == 200
    assert response.json() == {"reply": "Hello! How can I help?"}


def test_every_request_asks_for_privacy_and_offers_the_tools(client, llm, set_today):
    set_today(2026, 5, 10)
    route = llm(text("Hi"))

    ask(client, "Hi")

    request = sent(route)
    assert request["provider"] == {"data_collection": "deny"}
    assert request["model"] == settings.openrouter_model
    assert [t["function"]["name"] for t in request["tools"]] == [
        "find_people", "list_upcoming", "add_person", "update_person", "delete_person",
    ]
    system = request["messages"][0]["content"]
    assert "Sunday 10 May 2026" in system
    assert "Family, Close friends" in system
    assert route.requests[0].headers["authorization"] == "Bearer test-key"


def test_the_conversation_so_far_is_sent(client, llm):
    route = llm(text("Done."), text("On 12 May."))

    ask(client, "Add Ana, 12 May")
    ask(client, "When is it?")

    assert sent(route)["messages"][1:] == [
        {"role": "user", "content": "Add Ana, 12 May"},
        {"role": "assistant", "content": "Done."},
        {"role": "user", "content": "When is it?"},
    ]


def test_add_a_person(client, llm):
    route = llm(
        call("add_person", {"name": "Ana", "birth_day": 12, "birth_month": 5, "birth_year": 1990, "label": "family"}),
        text("Saved Ana, 12 May."),
    )

    response = ask(client, "Add Ana, 12 May 1990, family")

    assert response.json() == {"reply": "Saved Ana, 12 May."}
    [ana] = client.get("/api/people").json()
    assert (ana["name"], ana["birth_day"], ana["birth_year"], ana["label"]["name"]) == ("Ana", 12, 1990, "Family")
    result = tool_result(route, 1)
    assert (result["name"], result["label"]) == ("Ana", "Family")
    assert sent(route, 1)["messages"][-1]["tool_call_id"] == "call_1"


def test_without_a_label_a_person_is_other(client, llm):
    llm(call("add_person", {"name": "Ana", "birth_day": 12, "birth_month": 5}), text("Saved."))

    ask(client, "Add Ana, 12 May")

    assert client.get("/api/people").json()[0]["label"]["name"] == "Other"


@pytest.mark.parametrize(
    ("arguments", "error"),
    [
        ({"name": "Ana", "birth_day": 30, "birth_month": 2}, "This date does not exist"),
        ({"name": "Ana", "birth_day": 12, "birth_month": 5, "label": "Cousins"}, 'There is no label "Cousins"'),
        ({"name": "", "birth_day": 12, "birth_month": 5}, "at least 1 character"),
        ({"name": "Ana", "birth_month": 5}, "birth_day"),
    ],
)
def test_mistakes_go_back_to_the_model_and_nothing_is_saved(client, llm, arguments, error):
    route = llm(call("add_person", arguments), text("Sorry, that did not work."))

    response = ask(client, "Add Ana")

    assert response.json() == {"reply": "Sorry, that did not work."}
    assert error in tool_result(route, 1)["error"]
    assert client.get("/api/people").json() == []


def test_unknown_labels_list_the_real_ones(client, llm):
    route = llm(call("add_person", {"name": "Ana", "birth_day": 12, "birth_month": 5, "label": "Cousins"}), text("?"))

    ask(client, "Add Ana")

    assert "The labels are: Family, Close friends, Friends" in tool_result(route, 1)["error"]


def test_find_people_ignores_case_and_accents(client, llm, add_person, set_today):
    set_today(2026, 5, 1)
    add_person("João Pereira", 3, 5, 1990)
    add_person("Ana", 12, 5)
    route = llm(call("find_people", {"name": "joao"}), text("3 May."))

    ask(client, "When is João's birthday?")

    [joao] = tool_result(route, 1)
    assert joao | {"id": 0} == {
        "id": 0, "name": "João Pereira", "birth_day": 3, "birth_month": 5, "birth_year": 1990,
        "label": "Other", "notes": None, "next_birthday": "2026-05-03", "days_until": 2, "turning": 36,
    }


def test_find_people_with_no_name_lists_everyone(client, llm, add_person):
    add_person("Rui", 1, 1)
    add_person("Ana", 2, 2)
    route = llm(call("find_people", {}), text("Two people."))

    ask(client, "Who have I saved?")

    assert [p["name"] for p in tool_result(route, 1)] == ["Ana", "Rui"]


def test_list_upcoming(client, llm, add_person, set_today):
    set_today(2026, 12, 20)
    add_person("Later", 1, 3)
    add_person("January", 5, 1)
    add_person("Soon", 22, 12)
    route = llm(call("list_upcoming", {"days": 30}), text("Two."))

    ask(client, "Who has a birthday this month?")

    assert [(p["name"], p["days_until"]) for p in tool_result(route, 1)] == [("Soon", 2), ("January", 16)]


def test_update_a_person(client, llm, add_person):
    ana = add_person("Ana", 12, 5, 1990, notes="Loves pottery")
    route = llm(call("update_person", {"id": ana["id"], "birth_day": 13, "label": "Friends"}), text("Updated."))

    ask(client, "Ana's birthday is actually the 13th, and she's a friend")

    updated = client.get(f"/api/people/{ana['id']}").json()
    assert (updated["birth_day"], updated["birth_year"], updated["notes"]) == (13, 1990, "Loves pottery")
    assert updated["label"]["name"] == "Friends"
    assert tool_result(route, 1)["birth_day"] == 13


def test_update_keeps_the_label_unless_told(client, llm, add_person, label_id):
    ana = add_person("Ana", 12, 5, label_id=label_id("Family"))
    llm(call("update_person", {"id": ana["id"], "name": "Ana Silva"}), text("Updated."))

    ask(client, "Ana's surname is Silva")

    assert client.get(f"/api/people/{ana['id']}").json()["label"]["name"] == "Family"


def test_an_invalid_update_changes_nothing(client, llm, add_person):
    ana = add_person("Ana", 31, 5)
    route = llm(call("update_person", {"id": ana["id"], "birth_month": 2}), text("That date does not exist."))

    ask(client, "Ana was born in February")

    assert "This date does not exist" in tool_result(route, 1)["error"]
    assert client.get(f"/api/people/{ana['id']}").json() == ana


def test_unknown_people_cannot_be_changed_or_deleted(client, llm):
    route = llm(call("update_person", {"id": 999, "name": "X"}), call("delete_person", {"id": 999}, "c2"), text("?"))

    ask(client, "Rename and delete 999")

    assert tool_result(route, 1) == {"error": "Nobody has the id 999."}
    assert tool_result(route, 2) == {"error": "Nobody has the id 999."}


def test_delete_a_person(client, llm, add_person):
    ana = add_person("Ana", 12, 5)
    route = llm(call("delete_person", {"id": ana["id"]}), text("Deleted Ana."))

    ask(client, "Yes, delete Ana")

    assert client.get("/api/people").json() == []
    assert tool_result(route, 1) == {"deleted": "Ana"}


def test_the_prompt_asks_to_confirm_before_deleting(client, llm):
    route = llm(text("Hi"))

    ask(client, "Hi")

    assert "Before deleting anyone, ask the user to confirm" in sent(route)["messages"][0]["content"]


def test_an_unknown_tool_goes_back_as_an_error(client, llm):
    route = llm(call("drop_everything", {}), text("I can't do that."))

    assert ask(client, "Drop it all").json() == {"reply": "I can't do that."}
    assert "error" in tool_result(route, 1)


def test_several_tool_calls_in_a_row(client, llm, add_person):
    add_person("Ana", 12, 5)
    route = llm(
        call("find_people", {"name": "Ana"}),
        call("add_person", {"name": "Rui", "birth_day": 12, "birth_month": 5}, "c2"),
        text("Rui is on the same day as Ana."),
    )

    assert ask(client, "Add Rui on Ana's birthday").json()["reply"] == "Rui is on the same day as Ana."
    assert len(route.requests) == 3
    assert {p["name"] for p in client.get("/api/people").json()} == {"Ana", "Rui"}


def test_gives_up_after_too_many_steps(client, llm):
    route = llm(*[call("find_people", {}, f"c{i}") for i in range(agent.MAX_STEPS + 1)])

    assert ask(client, "Loop").json() == {"reply": agent.GAVE_UP}
    assert len(route.requests) == agent.MAX_STEPS


def test_only_the_last_20_messages_are_sent(client, llm):
    keep(*[("user", f"message {i}") for i in range(25)])
    route = llm(text("Ok"))

    ask(client, "the newest")

    messages = sent(route)["messages"]
    assert len(messages) == 21  # the instructions plus 20
    assert messages[1]["content"] == "message 6"
    assert messages[-1]["content"] == "the newest"


def test_earlier_messages_are_sent_however_long_ago(client, llm):
    keep(("user", "Add Ana, 12 May"), ("assistant", "Saved Ana."), hours_ago=30)
    route = llm(text("Ok"))

    ask(client, "That was wrong, it's the 13th")

    assert [m["content"] for m in sent(route)["messages"][1:]] == [
        "Add Ana, 12 May", "Saved Ana.", "That was wrong, it's the 13th",
    ]


def test_a_new_conversation_forgets_the_earlier_messages_but_keeps_them(client, llm):
    keep(("user", "before"), ("assistant", "noted"))
    assert client.post("/api/chat/new").status_code == 204
    route = llm(text("Ok"))

    ask(client, "after")

    assert [m["content"] for m in sent(route)["messages"][1:]] == ["after"]
    assert history(client) == [("user", "before"), ("assistant", "noted"), ("user", "after"), ("assistant", "Ok")]


@pytest.mark.parametrize(
    "body",
    [{}, {"message": ""}, {"message": "x" * 4001}, {"messages": [{"role": "user", "content": "Hi"}]}],
)
def test_invalid_messages_are_rejected(client, llm, body):
    route = llm(text("Hi"))

    assert client.post("/api/chat", json=body).status_code == 422
    assert route.requests == []
    assert history(client) == []


def test_without_a_key_the_assistant_says_it_is_not_set_up(client, monkeypatch):
    monkeypatch.setattr(settings, "openrouter_api_key", "")

    response = ask(client, "Hi")

    assert response.status_code == 503
    assert response.json()["detail"] == "The assistant is not set up yet."


def test_an_openrouter_failure_is_reported(client, llm):
    llm(*[{"error": {"message": "down"}}] * 3, status=500)  # the client retries twice

    response = ask(client, "Hi")

    assert response.status_code == 502
    assert response.json()["detail"] == "The assistant is not available right now. Please try again later."


# Voice: the real speech-to-text model runs on a recorded clip.

CLIP = Path(__file__).parent / "fixtures" / "add-ana.wav"


def silence() -> bytes:
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as audio:
        audio.setnchannels(1)
        audio.setsampwidth(2)
        audio.setframerate(16000)
        audio.writeframes(b"\0" * 32000)
    return buffer.getvalue()


def test_voice_is_transcribed_and_answered(client, llm):
    route = llm(text("Saved Ana on 12 May."))

    with CLIP.open("rb") as clip:
        response = client.post("/api/chat/voice", files={"audio": ("clip.wav", clip, "audio/wav")})

    assert response.status_code == 200
    body = response.json()
    assert "12th of May" in body["transcript"]
    assert body["reply"] == "Saved Ana on 12 May."
    assert sent(route)["messages"][-1] == {"role": "user", "content": body["transcript"]}


def test_voice_continues_the_conversation(client, llm):
    keep(("user", "Hi"), ("assistant", "Hello"))
    route = llm(text("Ok"))

    with CLIP.open("rb") as clip:
        client.post("/api/chat/voice", files={"audio": ("clip.wav", clip)})

    assert sent(route)["messages"][1:3] == [{"role": "user", "content": "Hi"}, {"role": "assistant", "content": "Hello"}]
    assert [role for role, _ in history(client)] == ["user", "assistant", "user", "assistant"]


def test_silence_is_not_sent_to_the_model(client, llm):
    route = llm(text("Should not be asked"))

    response = client.post("/api/chat/voice", files={"audio": ("silence.wav", silence(), "audio/wav")})

    assert response.json() == {"transcript": "", "reply": "I didn't catch that. Please try again."}
    assert route.requests == []


def test_silence_is_not_kept(client, llm):
    llm(text("Should not be asked"))

    client.post("/api/chat/voice", files={"audio": ("silence.wav", silence(), "audio/wav")})

    assert history(client) == []


# History


def test_messages_and_replies_are_kept(client, llm):
    llm(text("Hello!"), text("Fine."))

    ask(client, "Hi")
    ask(client, "How are you?")

    response = client.get("/api/chat/history").json()
    assert history(client) == [("user", "Hi"), ("assistant", "Hello!"), ("user", "How are you?"), ("assistant", "Fine.")]
    assert response["conversation_started_at"] is None
    assert all(m["created_at"] for m in response["messages"])


def test_a_failed_answer_keeps_the_question(client, llm):
    llm(*[{"error": {"message": "down"}}] * 3, status=500)

    ask(client, "Hi")

    assert history(client) == [("user", "Hi")]


def test_new_conversation_is_recorded(client):
    client.post("/api/chat/new")

    assert client.get("/api/chat/history").json()["conversation_started_at"] is not None


def test_clear_history(client, llm):
    keep(("user", "Hi"), ("assistant", "Hello"))

    assert client.delete("/api/chat/history").status_code == 204
    assert history(client) == []


def test_old_messages_are_deleted_after_the_set_number_of_days(client):
    from app.chat import delete_old_messages

    keep(("user", "31 days old"), hours_ago=31 * 24)
    keep(("user", "29 days old"), hours_ago=29 * 24)

    delete_old_messages()
    assert history(client) == [("user", "29 days old")]

    client.patch("/api/settings", json={"chat_history_days": 7})
    delete_old_messages()
    assert history(client) == []


def test_the_morning_job_also_deletes_old_messages(client, monkeypatch):
    from app import reminders

    keep(("user", "very old"), hours_ago=40 * 24)
    monkeypatch.setattr(reminders, "check", lambda: None)

    reminders.daily()

    assert history(client) == []
