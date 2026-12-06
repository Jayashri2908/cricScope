"""Formatting helpers shared by the Streamlit pages."""

from __future__ import annotations

import html


def esc(value: object) -> str:
    """Escape a value for safe interpolation into a small HTML block."""
    return html.escape(str(value))


def fmt_int(value: object) -> str:
    """Format an integer with thousands separators, tolerating None/blank."""
    try:
        return f"{int(value):,}"
    except (TypeError, ValueError):
        return "—"


def fmt_dec(value: object, digits: int = 1) -> str:
    """Format a decimal, tolerating None/blank."""
    try:
        return f"{float(value):.{digits}f}"
    except (TypeError, ValueError):
        return "—"


def initials(name: str) -> str:
    """Return up to two initials for an avatar."""
    parts = [part for part in str(name).split() if part]
    if not parts:
        return "?"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


def score(runs: object, not_out: bool = False) -> str:
    """Render a batting score with the not-out marker."""
    suffix = "*" if not_out else ""
    return f"{fmt_int(runs)}{suffix}"
