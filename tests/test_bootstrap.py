"""Tests for the deployment database bootstrap (no built DuckDB required)."""

from __future__ import annotations

import gzip
import hashlib
import sys
from pathlib import Path

APP_DIR = Path(__file__).resolve().parents[1] / "app"
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from utils import data as app_data  # noqa: E402


def _snapshot(tmp_path: Path, payload: bytes) -> tuple[str, str]:
    source = tmp_path / "snapshot.duckdb.gz"
    source.write_bytes(gzip.compress(payload))
    return source.as_uri(), hashlib.sha256(payload).hexdigest()


def test_ensure_database_downloads_gzip_snapshot(tmp_path: Path, monkeypatch) -> None:
    url, sha = _snapshot(tmp_path, b"duckdb-bytes" * 100)
    target = tmp_path / "processed" / "t20.duckdb"
    monkeypatch.setattr(app_data, "DB_PATH", target)
    monkeypatch.setenv("CRICSCOPE_DB_URL", url)
    monkeypatch.setenv("CRICSCOPE_DB_SHA256", sha)
    monkeypatch.delenv("CRICSCOPE_DB_TOKEN", raising=False)
    app_data.ensure_database.clear()

    ready, error = app_data.ensure_database()

    assert (ready, error) == (True, "")
    assert target.read_bytes() == b"duckdb-bytes" * 100
    assert not list(target.parent.glob("*.download"))
    assert not list(target.parent.glob("*.tmp"))


def test_ensure_database_rejects_checksum_mismatch(tmp_path: Path, monkeypatch) -> None:
    url, _ = _snapshot(tmp_path, b"duckdb-bytes")
    target = tmp_path / "processed" / "t20.duckdb"
    monkeypatch.setattr(app_data, "DB_PATH", target)
    monkeypatch.setenv("CRICSCOPE_DB_URL", url)
    monkeypatch.setenv("CRICSCOPE_DB_SHA256", "0" * 64)
    app_data.ensure_database.clear()

    ready, error = app_data.ensure_database()

    assert ready is False
    assert "checksum mismatch" in error
    assert not target.exists()
    assert not list(target.parent.glob("*.tmp"))


def test_ensure_database_is_noop_without_url(tmp_path: Path, monkeypatch) -> None:
    target = tmp_path / "processed" / "t20.duckdb"
    monkeypatch.setattr(app_data, "DB_PATH", target)
    monkeypatch.delenv("CRICSCOPE_DB_URL", raising=False)
    app_data.ensure_database.clear()

    assert app_data.ensure_database() == (False, "")
    assert not target.exists()


def test_ensure_database_short_circuits_when_db_exists(tmp_path: Path, monkeypatch) -> None:
    target = tmp_path / "t20.duckdb"
    target.write_bytes(b"existing")
    monkeypatch.setattr(app_data, "DB_PATH", target)
    monkeypatch.setenv("CRICSCOPE_DB_URL", "https://invalid.example/snapshot.gz")
    app_data.ensure_database.clear()

    assert app_data.ensure_database() == (True, "")
    assert target.read_bytes() == b"existing"
