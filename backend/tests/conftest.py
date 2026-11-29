"""Shared fixtures: the real app with a fake ML model (no MLflow needed)."""
import json
import os
import sys
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]
os.chdir(BACKEND)  # data paths are relative (../data/...)
sys.path.insert(0, str(BACKEND))

try:
    import mlflow  # noqa: F401
except ImportError:  # mlflow not installed: the tests never call it, so a tiny stub is enough
    sys.path.append(str(BACKEND / "tests" / "stubs"))

import numpy as np
from fastapi.testclient import TestClient

from app.services import prediction as P
from app.services import prediction_store as store

FEATURES = json.loads((BACKEND.parent / "ml-training" / "upcoming_race_features.json").read_text())


class FakeModel:
    def predict(self, X):
        return -(X["driver_form_5_race"].to_numpy() + 0.5 * X["driver_track_affinity"].to_numpy())

    def predict_proba(self, X):
        p = np.clip(X["driver_dnf_rate_5_race"].to_numpy() * 0.5 + 0.05, 0, 1)
        return np.stack([1 - p, p], axis=1)


def fake_artifacts():
    return FakeModel(), FakeModel(), FakeModel(), FEATURES


def reset_store():
    store._drivers, store._constructors = {}, {}
    store._state.update(predictions="loading", source=None, updatedAt=None, error=None)


@pytest.fixture(autouse=True)
def isolated_store(tmp_path, monkeypatch):
    """Every test starts with an empty store and a temp cache file."""
    monkeypatch.setattr(store, "CACHE_FILE", tmp_path / "cache" / "predictions.json")
    reset_store()
    yield
    reset_store()


@pytest.fixture(scope="session")
def snapshot(tmp_path_factory):
    """Predict all upcoming rounds once (a few seconds) and keep the result."""
    from app.services.upcomming_race import upcoming_races_view
    old = store.CACHE_FILE
    store.CACHE_FILE = tmp_path_factory.mktemp("snap") / "p.json"
    orig = P._load_latest_run_artifacts
    P._load_latest_run_artifacts = fake_artifacts
    try:
        P.load_all_predictions(upcoming_races_view())
        return store._drivers, store._constructors
    finally:
        P._load_latest_run_artifacts = orig
        store.CACHE_FILE = old
        reset_store()


@pytest.fixture
def client(snapshot):
    """App with predictions loaded (status 'ready'). No lifespan, so no background thread."""
    from app.main import app
    store.set_data(snapshot[0], snapshot[1], "mlflow")
    return TestClient(app)


@pytest.fixture
def loading_client():
    """App with an empty store (status 'loading')."""
    from app.main import app
    return TestClient(app)


@pytest.fixture
def rounds(client):
    return [r["round"] for r in client.get("/races/upcoming").json()]
