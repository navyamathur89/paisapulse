"""Who is calling: a Google ID token in the Authorization header, verified here.

Only the token's `sub` (Google's stable, opaque user ID) is used. Email, name and picture in
the token are ignored and never stored.
"""
from __future__ import annotations

import hmac
import os

from fastapi import Header, HTTPException

_UNAUTHORISED = {
    "code": "signed_out",
    "message": "You're signed out.",
    "next_step": "Sign in again to see your saved months.",
}


def _test_sub(token: str) -> str | None:
    """Local and CI end-to-end tests only: `test:<secret>:<sub>`.

    Off unless PP_TEST_AUTH_SECRET is set, and refused outright in production.
    """
    secret = os.environ.get("PP_TEST_AUTH_SECRET")
    if not secret or os.environ.get("PP_ENV") == "production" or not token.startswith("test:"):
        return None
    _, given, sub = (token.split(":", 2) + ["", ""])[:3]
    if sub and hmac.compare_digest(given, secret):
        return f"test|{sub}"
    return None


def verify_google_token(token: str) -> str:
    """Return the Google `sub` for a valid ID token issued to this app, else raise."""
    test = _test_sub(token)
    if test:
        return test
    client_id = os.environ.get("GOOGLE_CLIENT_ID")
    if not client_id:
        raise HTTPException(status_code=503, detail={
            "code": "accounts_off",
            "message": "Sign-in isn't switched on here yet.",
            "next_step": "Use guest mode for now. Nothing is saved.",
        })
    from google.auth.transport import requests as g_requests
    from google.oauth2 import id_token

    try:
        info = id_token.verify_oauth2_token(token, g_requests.Request(), client_id)
    except Exception:
        raise HTTPException(status_code=401, detail=_UNAUTHORISED) from None
    if info.get("iss") not in ("accounts.google.com", "https://accounts.google.com") or not info.get("sub"):
        raise HTTPException(status_code=401, detail=_UNAUTHORISED)
    return str(info["sub"])


def current_sub(authorization: str | None = Header(default=None)) -> str:
    """FastAPI dependency: the signed-in user's Google sub."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail=_UNAUTHORISED)
    return verify_google_token(authorization[7:].strip())
