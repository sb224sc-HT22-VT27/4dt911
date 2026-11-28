"""Holds the prediction caches, the loading status and the disk copy.

Readers always get a complete dict: new data is built first and then swapped in under a lock.
"""
import json
import logging
import threading
from datetime import datetime, timezone
from pathlib import Path

from pydantic import ValidationError

from app.schemas.prediction import ConstructorPrediction, DriverPrediction

log = logging.getLogger(__name__)

CACHE_FILE = Path(__file__).resolve().parents[2] / "cache" / "predictions.json"

# {season: {round: {slug_or_team_key: prediction}}}
_drivers: dict[str, dict[str, dict[str, DriverPrediction]]] = {}
_constructors: dict[str, dict[str, dict[str, ConstructorPrediction]]] = {}
_state = {"predictions": "loading", "source": None, "updatedAt": None, "error": None}
_lock = threading.Lock()


def driver_cache() -> dict:
    return _drivers


def constructor_cache() -> dict:
    return _constructors


def has_data() -> bool:
    return any(_drivers.values())


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def status() -> dict:
    with _lock:
        rounds = sorted({r for by_round in _drivers.values() for r in by_round}, key=int)
        return {**_state, "rounds": rounds}


def set_data(drivers: dict, constructors: dict, source: str, updated_at: str | None = None) -> None:
    """Swap in new caches. source 'mlflow' -> status ready, 'disk' -> status cached."""
    global _drivers, _constructors
    with _lock:
        _drivers, _constructors = drivers, constructors
        _state.update(predictions="ready" if source == "mlflow" else "cached",
                      source=source, updatedAt=updated_at or _now(), error=None)


def set_error(message: str) -> None:
    """MLflow failed: keep serving the cache if there is one."""
    with _lock:
        _state["predictions"] = "cached" if any(_drivers.values()) else "failed"
        _state["error"] = message


def save_to_disk() -> None:
    try:
        data = {
            "savedAt": _now(),
            "drivers": {s: {r: {k: p.model_dump() for k, p in rd.items()} for r, rd in by.items()}
                        for s, by in _drivers.items()},
            "constructors": {s: {r: {k: p.model_dump() for k, p in rd.items()} for r, rd in by.items()}
                             for s, by in _constructors.items()},
        }
        CACHE_FILE.parent.mkdir(parents=True, exist_ok=True)
        tmp = CACHE_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(data))
        tmp.replace(CACHE_FILE)  # atomic, so a crash never leaves a half-written file
        log.info("Saved predictions to %s", CACHE_FILE)
    except Exception:
        log.exception("Could not save the prediction cache")


def load_from_disk() -> bool:
    """Load and validate the cache file. A missing or corrupt file is ignored."""
    if not CACHE_FILE.exists():
        return False
    try:
        raw = json.loads(CACHE_FILE.read_text())
        drivers = {s: {r: {k: DriverPrediction.model_validate(p) for k, p in rd.items()}
                       for r, rd in by.items()} for s, by in raw["drivers"].items()}
        constructors = {s: {r: {k: ConstructorPrediction.model_validate(p) for k, p in rd.items()}
                            for r, rd in by.items()} for s, by in raw["constructors"].items()}
        if not any(drivers.values()):
            raise ValueError("cache file has no predictions")
    except (OSError, ValueError, KeyError, AttributeError, TypeError, ValidationError) as e:
        log.warning("Ignoring corrupt prediction cache %s: %s", CACHE_FILE, str(e)[:200])
        return False
    set_data(drivers, constructors, "disk", raw.get("savedAt"))
    log.info("Loaded predictions from disk cache")
    return True
