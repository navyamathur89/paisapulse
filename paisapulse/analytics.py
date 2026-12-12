"""Anonymous product analytics.

Events go to PostHog only if POSTHOG_KEY is set in Streamlit secrets. Each browser session gets a
random ID. Events never contain amounts, merchant names, dates or anything else from a statement.
"""
from __future__ import annotations

import time
import uuid

import streamlit as st

_client = None


def _get_client():
    global _client
    if _client is not None:
        return _client or None
    try:
        key = st.secrets.get("POSTHOG_KEY")
        host = st.secrets.get("POSTHOG_HOST", "https://us.i.posthog.com")
    except Exception:  # no secrets file (local runs)
        key = None
    if not key:
        _client = False
        return None
    from posthog import Posthog

    _client = Posthog(key, host=host)
    return _client


def session_id() -> str:
    if "analytics_id" not in st.session_state:
        st.session_state.analytics_id = str(uuid.uuid4())
    return st.session_state.analytics_id


def track(event: str, **props) -> None:
    """Send one event. Never raises: analytics must not break the app."""
    st.session_state.setdefault("event_log", []).append((time.strftime("%H:%M:%S"), event, props))
    client = _get_client()
    if not client:
        return
    try:
        client.capture(
            event=event,
            distinct_id=session_id(),
            properties={**props, "$process_person_profile": False, "app_version": "v0.2"},
        )
    except Exception:
        pass


def track_once(event: str, key: str | None = None, **props) -> None:
    """Send an event at most once per session (for example app_opened)."""
    seen = st.session_state.setdefault("tracked_once", set())
    k = key or event
    if k not in seen:
        seen.add(k)
        track(event, **props)


def bucket(n: int) -> str:
    """Turn a count into a coarse bucket so events don't carry exact figures."""
    for limit, label in [(0, "0"), (25, "1-25"), (100, "26-100"), (250, "101-250"), (500, "251-500")]:
        if n <= limit:
            return label
    return "500+"
