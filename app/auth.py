import secrets
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import settings

bearer = HTTPBearer(auto_error=False)


def require_passcode(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> None:
    given = credentials.credentials if credentials else ""
    if not secrets.compare_digest(given.encode(), settings.app_passcode.encode()):
        raise HTTPException(401, "Wrong or missing passcode", headers={"WWW-Authenticate": "Bearer"})
