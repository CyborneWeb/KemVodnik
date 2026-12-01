#!/usr/bin/env python3
"""Initialize the NevSnov 2.0 offline SQLite database from db/schema.sql."""

from __future__ import annotations

import argparse
import sqlite3
import sys
from pathlib import Path

from config import DB_PATH, SCHEMA_PATH


def init_db(db_path: Path = DB_PATH, schema_path: Path = SCHEMA_PATH, reset: bool = False) -> None:
    """Create (or reset) the SQLite database using schema.sql."""
    if not schema_path.exists():
        raise FileNotFoundError(f"Schema file not found: {schema_path}")

    db_path.parent.mkdir(parents=True, exist_ok=True)

    if reset and db_path.exists():
        db_path.unlink()
        for suffix in ("-wal", "-shm"):
            sidecar = Path(f"{db_path}{suffix}")
            if sidecar.exists():
                sidecar.unlink()

    schema_sql = schema_path.read_text(encoding="utf-8")

    conn = sqlite3.connect(db_path)
    try:
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.executescript(schema_sql)
        conn.commit()

        # Verify created tables and virtual tables
        rows = conn.execute(
            "SELECT type, name FROM sqlite_master "
            "WHERE type IN ('table', 'trigger', 'index') "
            "AND name NOT LIKE 'sqlite_%' "
            "AND name NOT LIKE 'substances_fts_%' "
            "ORDER BY type, name;"
        ).fetchall()
    finally:
        conn.close()

    print(f"Initialized SQLite database at: {db_path}")
    for obj_type, name in rows:
        print(f"  - [{obj_type}] {name}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Initialize NevSnov 2.0 SQLite database.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Delete existing database file before initializing.",
    )
    parser.add_argument(
        "--db",
        type=Path,
        default=DB_PATH,
        help=f"Target SQLite DB path (default: {DB_PATH})",
    )
    parser.add_argument(
        "--schema",
        type=Path,
        default=SCHEMA_PATH,
        help=f"SQL schema file path (default: {SCHEMA_PATH})",
    )
    args = parser.parse_args()
    init_db(db_path=args.db, schema_path=args.schema, reset=args.reset)
    return 0


if __name__ == "__main__":
    sys.exit(main())
