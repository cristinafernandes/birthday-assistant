import logging
from datetime import datetime, timedelta
from typing import Annotated

import openai
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app import agent, app_settings
from app.birthdays import Today
from app.config import settings
from app.db import DbSession
from app.models import ChatMessage
from app.people import AfterChange
from app.transcribe import transcribe

log = logging.getLogger(__name__)

router = APIRouter(prefix="/chat", tags=["chat"])

NOT_HEARD = "I didn't catch that. Please try again."

# What the assistant sees: the latest messages since the last "New conversation".
CONTEXT_MESSAGES = 20


class MessageIn(BaseModel):
    message: Annotated[str, Field(min_length=1, max_length=4000)]


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: str
    content: str
    created_at: datetime


class History(BaseModel):
    messages: list[MessageOut]
    conversation_started_at: datetime | None


class ChatOut(BaseModel):
    reply: str


class VoiceOut(ChatOut):
    transcript: str


def get_llm() -> openai.OpenAI:
    if not settings.openrouter_api_key:
        log.warning("The assistant needs OPENROUTER_API_KEY in .env")
        raise HTTPException(503, "The assistant is not set up yet.")
    return agent.llm_client()


Llm = Annotated[openai.OpenAI, Depends(get_llm)]


def context(session: Session) -> list[dict[str, str]]:
    """The latest messages of the current conversation, oldest first."""
    query = select(ChatMessage)
    started = app_settings.conversation_started_at(session)
    if started:
        query = query.where(ChatMessage.created_at >= started)
    recent = session.scalars(
        query.order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
        .limit(CONTEXT_MESSAGES)
    ).all()
    return [{"role": message.role, "content": message.content} for message in reversed(recent)]


def answer(text: str, session: Session, today: Today, llm: Llm) -> str:
    """Keeps the message, asks the assistant with the conversation so far, and keeps the reply."""
    session.add(ChatMessage(role="user", content=text))
    session.commit()
    try:
        reply = agent.reply(context(session), session, today, llm)
    except openai.APIError:
        raise HTTPException(502, "The assistant is not available right now. Please try again later.")
    session.add(ChatMessage(role="assistant", content=reply))
    session.commit()
    return reply


@router.post("", dependencies=[AfterChange])
def chat(data: MessageIn, session: DbSession, today: Today, llm: Llm) -> ChatOut:
    return ChatOut(reply=answer(data.message.strip() or data.message, session, today, llm))


@router.post("/voice", dependencies=[AfterChange])
def chat_by_voice(
    audio: Annotated[UploadFile, File()], session: DbSession, today: Today, llm: Llm
) -> VoiceOut:
    transcript = transcribe(audio.file)[:4000]
    if not transcript:
        return VoiceOut(transcript="", reply=NOT_HEARD)
    return VoiceOut(transcript=transcript, reply=answer(transcript, session, today, llm))


@router.get("/history")
def history(session: DbSession) -> History:
    messages = session.scalars(select(ChatMessage).order_by(ChatMessage.created_at, ChatMessage.id)).all()
    return History(messages=messages, conversation_started_at=app_settings.conversation_started_at(session))


@router.post("/new", status_code=204)
def new_conversation(session: DbSession) -> None:
    """The assistant forgets the conversation so far. The messages stay in the history."""
    now = session.scalar(select(func.now()))
    app_settings.put(session, "conversation_started_at", now.isoformat())


@router.delete("/history", status_code=204)
def clear_history(session: DbSession) -> None:
    session.execute(delete(ChatMessage))
    session.commit()


def delete_old_messages() -> None:
    """Deletes messages older than the number of days in the settings. Run daily."""
    from app.db import engine

    with Session(engine) as session:
        days = int(app_settings.get(session, "chat_history_days"))
        cutoff = session.scalar(select(func.now())) - timedelta(days=days)
        session.execute(delete(ChatMessage).where(ChatMessage.created_at < cutoff))
        session.commit()
