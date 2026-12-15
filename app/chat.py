import json
from typing import Annotated, Literal

import openai
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field, TypeAdapter, ValidationError, field_validator

from app import agent
from app.birthdays import Today
from app.config import settings
from app.db import DbSession
from app.people import AfterChange
from app.transcribe import transcribe

router = APIRouter(prefix="/chat", tags=["chat"])

NOT_HEARD = "I didn't catch that. Please try again."


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


History = Annotated[list[ChatMessage], Field(max_length=100)]


class ChatIn(BaseModel):
    messages: History

    @field_validator("messages")
    @classmethod
    def ends_with_the_user(cls, messages: list[ChatMessage]) -> list[ChatMessage]:
        if not messages or messages[-1].role != "user":
            raise ValueError("The last message must be from the user")
        return messages


class ChatOut(BaseModel):
    reply: str


class VoiceOut(ChatOut):
    transcript: str


def get_llm() -> openai.OpenAI:
    if not settings.openrouter_api_key:
        raise HTTPException(503, "The assistant is not set up yet: add OPENROUTER_API_KEY to .env.")
    return agent.llm_client()


Llm = Annotated[openai.OpenAI, Depends(get_llm)]


def answer(messages: list[ChatMessage], session: DbSession, today: Today, llm: Llm) -> str:
    history = [message.model_dump() for message in messages[-20:]]  # enough context, bounded cost
    try:
        return agent.reply(history, session, today, llm)
    except openai.APIError:
        raise HTTPException(502, "The assistant is not available right now. Please try again later.")


@router.post("", dependencies=[AfterChange])
def chat(data: ChatIn, session: DbSession, today: Today, llm: Llm) -> ChatOut:
    return ChatOut(reply=answer(data.messages, session, today, llm))


@router.post("/voice", dependencies=[AfterChange])
def chat_by_voice(
    audio: Annotated[UploadFile, File()],
    session: DbSession,
    today: Today,
    llm: Llm,
    history: Annotated[str, Form(description="Earlier messages, as JSON")] = "[]",
) -> VoiceOut:
    try:
        earlier = TypeAdapter(History).validate_json(history)
    except ValidationError as error:
        raise HTTPException(422, json.loads(error.json()))

    transcript = transcribe(audio.file)
    if not transcript:
        return VoiceOut(transcript="", reply=NOT_HEARD)
    messages = [*earlier, ChatMessage(role="user", content=transcript[:4000])]
    return VoiceOut(transcript=transcript, reply=answer(messages, session, today, llm))
