"""Shared paths and source definitions for the pipeline."""

from __future__ import annotations

from pathlib import Path
from typing import TypedDict

REPO_ROOT = Path(__file__).resolve().parents[1]

DATA_DIR = REPO_ROOT / "data"
RAW_DIR = DATA_DIR / "raw"
INCOMING_DIR = RAW_DIR / "incoming"
EXTRACTED_DIR = RAW_DIR / "extracted"
INTERIM_DIR = DATA_DIR / "interim"
PROCESSED_DIR = DATA_DIR / "processed"
ENRICHMENT_DIR = DATA_DIR / "enrichment"

CRICSHEET_BASE = "https://cricsheet.org/downloads"


class CricsheetFile(TypedDict):
    filename: str
    url: str
    kind: str
    label: str


# Covered competitions: all men's T20 internationals plus five franchise
# leagues. The Pakistan Super League (PSL) is intentionally excluded and no
# PSL data is downloaded, parsed or exposed anywhere in the app.
# Cricsheet's site may serve an anti-bot page to scripts. The downloader
# falls back to files placed in data/raw/incoming/ by the user.
CRICSHEET_FILES: dict[str, CricsheetFile] = {
    "t20i_male": {
        "filename": "t20s_male_json.zip",
        "url": f"{CRICSHEET_BASE}/t20s_male_json.zip",
        "kind": "zip",
        "label": "All men's T20I matches",
    },
    "ipl": {
        "filename": "ipl_json.zip",
        "url": f"{CRICSHEET_BASE}/ipl_json.zip",
        "kind": "zip",
        "label": "Indian Premier League",
    },
    "bbl": {
        "filename": "bbl_json.zip",
        "url": f"{CRICSHEET_BASE}/bbl_json.zip",
        "kind": "zip",
        "label": "Big Bash League",
    },
    "cpl": {
        "filename": "cpl_json.zip",
        "url": f"{CRICSHEET_BASE}/cpl_json.zip",
        "kind": "zip",
        "label": "Caribbean Premier League",
    },
    "sa20": {
        "filename": "sat_json.zip",
        "url": f"{CRICSHEET_BASE}/sat_json.zip",
        "kind": "zip",
        "label": "SA20",
    },
    "ilt20": {
        "filename": "ilt_json.zip",
        "url": f"{CRICSHEET_BASE}/ilt_json.zip",
        "kind": "zip",
        "label": "International League T20",
    },
    "people": {
        "filename": "people.csv",
        "url": "https://cricsheet.org/register/people.csv",
        "kind": "csv",
        "label": "People register",
    },
}

CRICSHEET_ATTRIBUTION = "Data provided by Cricsheet (https://cricsheet.org/)."


def ensure_dirs() -> None:
    """Create the data directories if they do not exist."""
    for path in (
        RAW_DIR,
        INCOMING_DIR,
        EXTRACTED_DIR,
        INTERIM_DIR,
        PROCESSED_DIR,
        ENRICHMENT_DIR,
    ):
        path.mkdir(parents=True, exist_ok=True)
