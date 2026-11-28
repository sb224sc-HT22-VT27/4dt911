"""Checks shared by the prediction based routes."""
import functools

from fastapi import HTTPException

from app.schemas.planner import Settings
from app.services import prediction_store as store
from app.services.upcomming_race import upcoming_races_view


@functools.cache
def _upcoming_rounds() -> frozenset[str]:
    return frozenset(r["round"] for r in upcoming_races_view())


def require_predictions() -> None:
    """503 until at least some predictions (fresh or from the disk cache) are available."""
    if store.has_data():
        return
    if store.status()["predictions"] == "failed":
        raise HTTPException(status_code=503, detail="Predictions are unavailable")
    raise HTTPException(status_code=503, detail="Predictions are still loading")


def check_settings(s: Settings) -> Settings:
    """Predictions must be ready and every round must be an upcoming round."""
    require_predictions()
    valid = _upcoming_rounds()
    bad = [r for r in s.rounds if r not in valid]
    if bad:
        raise HTTPException(
            status_code=422,
            detail=f"Unknown or non-upcoming rounds: {bad}. Valid rounds: {sorted(valid, key=int)}")
    if len(set(s.rounds)) != len(s.rounds):
        raise HTTPException(status_code=422, detail="Duplicate rounds are not allowed")
    return s
