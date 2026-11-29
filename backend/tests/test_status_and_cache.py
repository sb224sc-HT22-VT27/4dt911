"""/status transitions and the disk cache."""
import json

from fastapi.testclient import TestClient

from app.services import prediction as P
from app.services import prediction_store as store
from tests.conftest import fake_artifacts


def test_status_loading(loading_client):
    s = loading_client.get("/status").json()
    assert s["predictions"] == "loading"
    assert s["rounds"] == [] and s["source"] is None and s["error"] is None


def test_status_ready(client, rounds):
    s = client.get("/status").json()
    assert s["predictions"] == "ready"
    assert s["source"] == "mlflow"
    assert s["rounds"] == rounds
    assert s["updatedAt"]


def test_background_load_success(loading_client, monkeypatch):
    monkeypatch.setattr(P, "_load_latest_run_artifacts", fake_artifacts)
    P.load_in_background()
    s = loading_client.get("/status").json()
    assert s["predictions"] == "ready" and s["rounds"]
    assert loading_client.get("/predictions", params={"rounds": s["rounds"][0]}).status_code == 200
    assert store.CACHE_FILE.exists()  # saved to the temp path


def test_background_load_failure(loading_client, monkeypatch):
    def fail():
        raise RuntimeError("mlflow down")
    monkeypatch.setattr(P, "_load_latest_run_artifacts", fail)
    P.load_in_background()
    s = loading_client.get("/status").json()
    assert s["predictions"] == "failed"
    assert "mlflow down" in s["error"]
    assert not store.CACHE_FILE.exists()


def test_failure_keeps_serving_cached_data(client, monkeypatch):
    store.save_to_disk()
    store.load_from_disk()
    monkeypatch.setattr(P, "_load_latest_run_artifacts", lambda: (_ for _ in ()).throw(RuntimeError("down")))
    P.load_in_background()
    s = client.get("/status").json()
    assert s["predictions"] == "cached" and s["error"]
    assert client.get("/predictions", params={"rounds": s["rounds"][0]}).status_code == 200


def test_disk_roundtrip(client):
    before = client.get("/predictions", params={"rounds": "18,19"}).json()
    store.save_to_disk()
    assert store.CACHE_FILE.exists()
    assert not store.CACHE_FILE.with_suffix(".tmp").exists()
    rounds = client.get("/status").json()["rounds"]

    from tests.conftest import reset_store
    reset_store()
    assert client.get("/predictions", params={"rounds": "18"}).status_code == 503

    assert store.load_from_disk() is True
    s = client.get("/status").json()
    assert s["predictions"] == "cached" and s["source"] == "disk" and s["rounds"] == rounds
    assert client.get("/predictions", params={"rounds": "18,19"}).json() == before


def test_missing_cache_file_is_fine():
    assert store.load_from_disk() is False
    assert store.status()["predictions"] == "loading"


def _corrupt(content):
    store.CACHE_FILE.parent.mkdir(parents=True, exist_ok=True)
    store.CACHE_FILE.write_text(content)
    assert store.load_from_disk() is False
    assert store.status()["predictions"] == "loading"
    assert not store.has_data()


def test_corrupt_cache_ignored_garbage():
    _corrupt("{not json")


def test_corrupt_cache_ignored_wrong_shape():
    _corrupt(json.dumps({"drivers": [], "constructors": {}}))
    _corrupt(json.dumps({"hello": "world"}))
    _corrupt(json.dumps({"drivers": {"2026": {"18": {"x": {"bad": 1}}}}, "constructors": {}}))


def test_empty_cache_ignored():
    _corrupt(json.dumps({"drivers": {}, "constructors": {}}))


def test_startup_uses_disk_cache(client, monkeypatch):
    from app import main
    store.save_to_disk()
    from tests.conftest import reset_store
    reset_store()
    monkeypatch.setattr(main, "load_in_background", lambda: None)  # no MLflow
    with TestClient(main.app) as c:
        s = c.get("/status").json()
        assert s["predictions"] == "cached"
        assert c.get("/predictions", params={"rounds": "18"}).status_code == 200


def test_startup_without_cache_is_loading(monkeypatch):
    from app import main
    monkeypatch.setattr(main, "load_in_background", lambda: None)
    with TestClient(main.app) as c:
        assert c.get("/status").json()["predictions"] == "loading"
        assert c.get("/predictions", params={"rounds": "18"}).status_code == 503
