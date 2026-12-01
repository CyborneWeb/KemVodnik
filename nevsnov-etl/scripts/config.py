"""Shared paths and logging helpers for the NevSnov 2.0 ETL pipeline."""

from __future__ import annotations

import logging
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = PROJECT_ROOT.parent

DATA_RAW_DIR = PROJECT_ROOT / "data" / "raw"
DATA_PROCESSED_DIR = PROJECT_ROOT / "data" / "processed"
INPUT_FALLBACK_DIR = REPO_ROOT / "input"

DB_DIR = PROJECT_ROOT / "db"
SCHEMA_PATH = DB_DIR / "schema.sql"
DB_PATH = DB_DIR / "nevsnov.db"

PARSE_ERRORS_LOG = DATA_PROCESSED_DIR / "parse_errors.log"

ERG_PDF_NAME = "ERG2024-Eng-Web-a.pdf"
ADR_VOL1_PDF_NAME = "2412006_E_ECE_TRANS_352_Vol.I_WEB_0.pdf"
ADR_VOL2_PDF_NAME = "2412010_E_ECE_TRANS_352_Vol.II_WEB.pdf"


def resolve_pdf_path(filename: str) -> Path:
    """Resolve an input PDF from data/raw/ with fallback to repo input/."""
    primary = DATA_RAW_DIR / filename
    if primary.exists():
        return primary.resolve()
    fallback = INPUT_FALLBACK_DIR / filename
    if fallback.exists():
        return fallback.resolve()
    raise FileNotFoundError(
        f"PDF '{filename}' not found in {DATA_RAW_DIR} or {INPUT_FALLBACK_DIR}"
    )


def get_error_logger(name: str) -> logging.Logger:
    """Return a logger that records WARNING/ERROR anomalies to parse_errors.log."""
    DATA_PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    logger = logging.getLogger(name)
    logger.setLevel(logging.INFO)
    if not logger.handlers:
        file_handler = logging.FileHandler(PARSE_ERRORS_LOG, encoding="utf-8")
        file_handler.setLevel(logging.WARNING)
        file_handler.setFormatter(
            logging.Formatter("%(asctime)s [%(levelname)s] %(name)s: %(message)s")
        )
        stream_handler = logging.StreamHandler()
        stream_handler.setLevel(logging.WARNING)
        stream_handler.setFormatter(
            logging.Formatter("[%(levelname)s] %(name)s: %(message)s")
        )
        logger.addHandler(file_handler)
        logger.addHandler(stream_handler)
    return logger
