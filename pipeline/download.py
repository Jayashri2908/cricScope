"""Download the Cricsheet archives used by the pipeline.

Cricsheet sometimes serves an anti-bot proof-of-work page to automated
clients. This script does not try to bypass that check. If a download is
blocked, it explains how to place the files in ``data/raw/incoming/`` and
then re-run the command.

Usage:
    python -m pipeline.download
    python -m pipeline.download --check
    python -m pipeline.download --no-download
    python -m pipeline.download --force
"""

from __future__ import annotations

import argparse
import shutil
import zipfile
from pathlib import Path

import requests

from .config import (
    CRICSHEET_FILES,
    EXTRACTED_DIR,
    INCOMING_DIR,
    RAW_DIR,
    CricsheetFile,
    ensure_dirs,
)


HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0 Safari/537.36"
    ),
    "Accept": "application/zip,text/csv,application/octet-stream,*/*",
}


class DownloadError(RuntimeError):
    """Raised when a file cannot be downloaded or validated."""


class BotChallengeError(DownloadError):
    """Raised when Cricsheet returns its anti-bot page instead of data."""


def _find_local(filename: str) -> Path | None:
    """Return a manually downloaded file from incoming/ or raw/, if present."""
    for directory in (INCOMING_DIR, RAW_DIR):
        candidate = directory / filename
        if candidate.is_file():
            return candidate
        for path in directory.iterdir():
            if path.is_file() and path.name.lower() == filename.lower():
                return path
    return None


def _looks_like_html(path: Path) -> bool:
    head = path.read_bytes()[:512].lower()
    return b"<html" in head or b"<!doctype html" in head


def _download(url: str, dest: Path, *, force: bool = False) -> Path:
    """Download one file, validating that it is not an HTML challenge page."""
    if dest.exists() and not force:
        return dest

    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_name(dest.name + ".part")

    try:
        with requests.get(url, headers=HEADERS, stream=True, timeout=90) as response:
            response.raise_for_status()
            content_type = response.headers.get("Content-Type", "").lower()
            if "text/html" in content_type:
                raise BotChallengeError(
                    "Cricsheet returned an HTML verification page instead of the file."
                )

            total = 0
            with tmp.open("wb") as handle:
                for chunk in response.iter_content(chunk_size=1024 * 1024):
                    if chunk:
                        handle.write(chunk)
                        total += len(chunk)

        if total < 1024:
            raise DownloadError(f"Downloaded file is unexpectedly small ({total} bytes).")
        if _looks_like_html(tmp):
            raise BotChallengeError(
                "Cricsheet returned an HTML verification page instead of the file."
            )
        if dest.suffix.lower() == ".zip":
            with tmp.open("rb") as handle:
                if handle.read(2) != b"PK":
                    raise BotChallengeError(
                        "Cricsheet returned a non-ZIP response for a ZIP download."
                    )

        tmp.replace(dest)
        return dest
    finally:
        tmp.unlink(missing_ok=True)


def _safe_extract(zip_path: Path, dest_dir: Path) -> None:
    """Extract a ZIP without allowing entries to escape the destination."""
    dest_dir.mkdir(parents=True, exist_ok=True)
    root = dest_dir.resolve()
    with zipfile.ZipFile(zip_path) as archive:
        for member in archive.infolist():
            target = (dest_dir / member.filename).resolve()
            if not target.is_relative_to(root):
                raise DownloadError(f"Unsafe path in {zip_path.name}: {member.filename}")
        archive.extractall(dest_dir)


def _count_json(directory: Path) -> int:
    return sum(1 for path in directory.rglob("*.json") if path.is_file())


def _extract_zip(zip_path: Path, dest_dir: Path, *, force: bool = False) -> int:
    """Extract a ZIP once; return the number of JSON files available."""
    if dest_dir.exists() and _count_json(dest_dir) > 0 and not force:
        return _count_json(dest_dir)

    tmp = dest_dir.with_name(dest_dir.name + ".tmp")
    if tmp.exists():
        shutil.rmtree(tmp)
    _safe_extract(zip_path, tmp)

    if dest_dir.exists():
        shutil.rmtree(dest_dir)
    tmp.rename(dest_dir)
    return _count_json(dest_dir)


def _print_manual_instructions(missing: list[CricsheetFile]) -> None:
    print()
    print("Cricsheet blocked automated downloads from this network.")
    print("Download the files in a browser, then save them here:")
    print(f"  {INCOMING_DIR}")
    print()
    for spec in missing:
        print(f"  - {spec['label']}")
        print(f"    {spec['url']}")
    print()
    print("Then re-run:")
    print("  python -m pipeline.download")
    print()
    print("The downloader will copy them into data/raw/ and extract the ZIPs.")


def _check() -> int:
    """Print the status of every expected file without downloading anything."""
    missing: list[CricsheetFile] = []
    print(f"Raw data directory: {RAW_DIR}")
    print()
    for key, spec in CRICSHEET_FILES.items():
        dest = RAW_DIR / spec["filename"]
        local = _find_local(spec["filename"])
        if dest.is_file():
            print(f"  [ok]      {spec['filename']} ({dest.stat().st_size:,} bytes)")
        elif local is not None:
            print(f"  [incoming]{spec['filename']} ({local.stat().st_size:,} bytes)")
        else:
            print(f"  [missing] {spec['filename']}")
            missing.append(spec)

        if spec["kind"] == "zip":
            extracted = EXTRACTED_DIR / key
            print(f"            extracted JSON: {_count_json(extracted):,}")

    if missing:
        _print_manual_instructions(missing)
        return 1
    return 0


def ensure_data(*, force: bool = False, allow_download: bool = True) -> int:
    """Ensure every Cricsheet file is present and ZIPs are extracted."""
    ensure_dirs()
    missing: list[CricsheetFile] = []

    for key, spec in CRICSHEET_FILES.items():
        dest = RAW_DIR / spec["filename"]

        if dest.is_file() and not force:
            print(f"[cached] {spec['filename']} ({dest.stat().st_size:,} bytes)")
        else:
            local = _find_local(spec["filename"])
            if local is not None:
                if local.resolve() != dest.resolve():
                    shutil.copy2(local, dest)
                print(f"[local]  {spec['filename']} <- {local}")
            elif allow_download:
                try:
                    print(f"[download] {spec['label']} ...")
                    _download(spec["url"], dest, force=force)
                    print(f"[ok]     {spec['filename']} ({dest.stat().st_size:,} bytes)")
                except (BotChallengeError, DownloadError, requests.RequestException) as exc:
                    print(f"[blocked] {spec['filename']}: {exc}")
                    missing.append(spec)
            else:
                print(f"[missing] {spec['filename']}")
                missing.append(spec)

        if spec["kind"] == "zip" and dest.is_file():
            count = _extract_zip(dest, EXTRACTED_DIR / key, force=force)
            print(f"[extract] {key}: {count:,} JSON files")

    if missing:
        _print_manual_instructions(missing)
        return 1

    print()
    print("All Cricsheet files are present.")
    print("Next: python -m pipeline.parse")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Download and extract the Cricsheet archives for the MVP."
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-download and re-extract files even if they already exist.",
    )
    parser.add_argument(
        "--no-download",
        action="store_true",
        help="Only use files already placed in data/raw/incoming/ or data/raw/.",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Report file status and exit without downloading.",
    )
    args = parser.parse_args(argv)

    ensure_dirs()
    if args.check:
        return _check()
    return ensure_data(force=args.force, allow_download=not args.no_download)


if __name__ == "__main__":
    raise SystemExit(main())
