import secrets
from collections import defaultdict, deque
from time import monotonic
from typing import Annotated

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import settings

bearer = HTTPBearer(auto_error=False)

# After this many wrong passcodes from one address within the window, that address is refused
# until the oldest of them is older than the window. Kept in memory, so a restart forgets them.
MAX_WRONG = 10
WINDOW = 15 * 60  # seconds
wrong_tries: defaultdict[str, deque[float]] = defaultdict(deque)


def require_passcode(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> None:
    now = monotonic()
    tries = wrong_tries[request.client.host if request.client else ""]
    while tries and tries[0] <= now - WINDOW:
        tries.popleft()
    if len(tries) >= MAX_WRONG:
        wait = int(tries[0] + WINDOW - now) + 1
        raise HTTPException(429, "Too many wrong passcodes. Try again later.", headers={"Retry-After": str(wait)})

    given = credentials.credentials if credentials else ""
    if not secrets.compare_digest(given.encode(), settings.app_passcode.encode()):
        tries.append(now)
        raise HTTPException(401, "Wrong or missing passcode", headers={"WWW-Authenticate": "Bearer"})
