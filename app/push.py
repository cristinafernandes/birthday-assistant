import json
import logging
from typing import Annotated

import requests
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from pywebpush import WebPushException, webpush
from sqlalchemy import delete, select

from app.config import settings
from app.db import DbSession
from app.models import PushSubscription
from app.people import AfterChange  # reminders that were waiting for a device go out now

log = logging.getLogger(__name__)

router = APIRouter(prefix="/push", tags=["push"])

# Shared, so tests can answer in place of the push services.
http = requests.Session()

GONE = {404, 410}  # the push service says the subscription no longer exists


class Keys(BaseModel):
    p256dh: Annotated[str, Field(min_length=1, max_length=200)]
    auth: Annotated[str, Field(min_length=1, max_length=100)]


class SubscriptionIn(BaseModel):
    endpoint: Annotated[str, Field(pattern=r"^https?://", max_length=2000)]
    keys: Keys


class Unsubscribe(BaseModel):
    endpoint: str


def require_keys() -> None:
    if not (settings.vapid_private_key and settings.vapid_public_key):
        log.warning("Notifications need VAPID keys in .env: uv run python -m app.vapid >> .env")
        raise HTTPException(503, "Notifications are not set up yet.")


@router.get("/key")
def public_key() -> dict[str, str]:
    """What the browser needs to subscribe."""
    require_keys()
    return {"public_key": settings.vapid_public_key}


@router.post("/subscriptions", status_code=204, dependencies=[AfterChange])
def subscribe(data: SubscriptionIn, session: DbSession) -> None:
    require_keys()
    session.execute(delete(PushSubscription).where(PushSubscription.endpoint == data.endpoint))
    session.add(PushSubscription(endpoint=data.endpoint, p256dh=data.keys.p256dh, auth=data.keys.auth))
    session.commit()


@router.delete("/subscriptions", status_code=204)
def unsubscribe(data: Unsubscribe, session: DbSession) -> None:
    session.execute(delete(PushSubscription).where(PushSubscription.endpoint == data.endpoint))
    session.commit()


def send(session: DbSession, title: str, body: str, tag: str) -> bool:
    """Sends a notification to every subscribed device. True if at least one device got it."""
    if not settings.vapid_private_key:
        return False
    delivered = False
    payload = json.dumps({"title": title, "body": body, "tag": tag, "url": "/"})
    for subscription in session.scalars(select(PushSubscription)).all():
        info = {"endpoint": subscription.endpoint, "keys": {"p256dh": subscription.p256dh, "auth": subscription.auth}}
        try:
            webpush(
                info,
                payload,
                vapid_private_key=settings.vapid_private_key,
                vapid_claims={"sub": settings.vapid_contact},
                ttl=24 * 60 * 60,
                timeout=10,
                requests_session=http,
            )
            delivered = True
        except WebPushException as error:
            status = error.response.status_code if error.response is not None else None
            if status in GONE:
                session.delete(subscription)
            else:
                log.warning("Push failed (%s); will try again at the next check", status)
        except requests.RequestException as error:
            log.warning("Push failed (%s); will try again at the next check", type(error).__name__)
    session.commit()
    return delivered
