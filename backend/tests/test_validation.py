"""422 / 503 / CORS contract."""
import pytest


@pytest.mark.parametrize("params", [
    {},                                    # rounds missing
    {"rounds": ""},                        # empty list
    {"rounds": "999"},                     # unknown round
    {"rounds": "abc"},
    {"rounds": "1"},                       # past race, not upcoming
    {"rounds": "FIRST"},
    {"rounds": "18,18"},                   # duplicate
    {"rounds": "18", "risk": "wild"},
    {"rounds": "18", "form": -1},
    {"rounds": "18", "form": 101},
    {"rounds": "18", "track": 101},
    {"rounds": "18", "track": -5},
    {"rounds": "18", "dnf": 100.5},
    {"rounds": "18", "dnf": -0.1},
    {"rounds": "18", "form": "x"},
])
@pytest.mark.parametrize("path", ["/predictions", "/predictions/by-round"])
def test_get_validation_422(client, path, params):
    assert client.get(path, params=params).status_code == 422


def test_too_many_rounds_422(client):
    assert client.get("/predictions", params={"rounds": ",".join(str(i) for i in range(18, 29))}).status_code == 422


def test_boundary_values_ok(client):
    r = client.get("/predictions", params={"rounds": "18", "form": 0, "track": 100, "dnf": 100})
    assert r.status_code == 200


def test_unknown_round_message_lists_valid_rounds(client):
    detail = client.get("/predictions", params={"rounds": "999"}).json()["detail"]
    assert "999" in detail and "18" in detail


def body(**kw):
    return {"rounds": ["18"], "drivers": [], "constructors": [], **kw}


@pytest.mark.parametrize("payload", [
    body(rounds=[]),
    body(rounds=["999"]),
    body(rounds=["18", "18"]),
    body(rounds=[str(i) for i in range(18, 29)]),
    body(risk="wild"),
    body(form=101),
    body(track=-1),
    body(dnf=101),
    body(drivers=list("abcdef")),
    body(drivers=["a", "a"]),
    body(constructors=["a", "b", "c"]),
    body(constructors=["a", "a"]),
    {"rounds": ["18"]},
])
def test_evaluate_validation_422(client, payload):
    assert client.post("/teams/evaluate", json=payload).status_code == 422


@pytest.mark.parametrize("extra", [
    {"budget": 0},
    {"budget": -5},
    {"budget": 200.1},
    {},                                                           # budget missing
    {"budget": 100, "freeTransfers": 4},
    {"budget": 100, "freeTransfers": -1},
    {"budget": 100, "maxTransfers": 8},
    {"budget": 100, "maxTransfers": -1},
    {"budget": 100, "rounds": ["999"]},
    {"budget": 100, "rounds": ["18", "18"]},
    {"budget": 100, "rounds": []},
    {"budget": 100, "form": 150},
    {"budget": 100, "currentTeam": {"drivers": list("abcdef"), "constructors": []}},
    {"budget": 100, "currentTeam": {"drivers": [], "constructors": ["a", "b", "c"]}},
    {"budget": 100, "currentTeam": {"drivers": ["a", "a"], "constructors": []}},
    {"budget": 100, "currentTeam": {"drivers": [], "constructors": ["a", "a"]}},
])
def test_optimize_validation_422(client, extra):
    payload = {"rounds": ["18"], **extra}
    assert client.post("/optimize", json=payload).status_code == 422


@pytest.mark.parametrize("extra", [{"maxTransfers": None}, {"maxTransfers": 7, "freeTransfers": 3}, {"budget": 200}])
def test_optimize_boundary_values_ok(client, extra):
    r = client.post("/optimize", json={"rounds": ["18"], "budget": 100, **extra})
    assert r.status_code == 200


# ---- 503 while loading ----------------------------------------------------

LOADING_503 = [
    ("get", "/predictions?rounds=18"),
    ("get", "/predictions/by-round?rounds=18"),
]


@pytest.mark.parametrize("method,url", LOADING_503)
def test_get_503_while_loading(loading_client, method, url):
    r = getattr(loading_client, method)(url)
    assert r.status_code == 503
    assert r.json() == {"detail": "Predictions are still loading"}


def test_post_503_while_loading(loading_client):
    r = loading_client.post("/teams/evaluate", json={"rounds": ["18"], "drivers": [], "constructors": []})
    assert r.status_code == 503
    assert r.json() == {"detail": "Predictions are still loading"}
    r = loading_client.post("/optimize", json={"rounds": ["18"], "budget": 100})
    assert r.status_code == 503


def test_503_unavailable_when_failed(loading_client):
    from app.services import prediction_store as store
    store.set_error("boom")
    r = loading_client.get("/predictions?rounds=18")
    assert r.status_code == 503
    assert r.json() == {"detail": "Predictions are unavailable"}


def test_non_prediction_endpoints_work_while_loading(loading_client):
    for url in ("/", "/status", "/drivers/", "/constructors/", "/races/", "/races/upcoming", "/stats/teammates"):
        assert loading_client.get(url).status_code == 200, url


def test_per_round_endpoints_404_while_loading(loading_client):
    assert loading_client.get("/predictions/2026/18").status_code == 404


# ---- CORS -----------------------------------------------------------------

def preflight(client, origin):
    return client.options("/optimize", headers={"Origin": origin, "Access-Control-Request-Method": "POST",
                                                 "Access-Control-Request-Headers": "content-type"})


def test_cors_allows_localhost_5174(client):
    r = preflight(client, "http://localhost:5174")
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] == "http://localhost:5174"


def test_cors_rejects_other_origin(client):
    r = preflight(client, "http://evil.example")
    assert "access-control-allow-origin" not in r.headers
    assert r.status_code == 400


def test_cors_header_on_normal_response(client):
    ok = client.get("/status", headers={"Origin": "http://localhost:5174"})
    assert ok.headers["access-control-allow-origin"] == "http://localhost:5174"
    bad = client.get("/status", headers={"Origin": "http://evil.example"})
    assert "access-control-allow-origin" not in bad.headers


# ---- player ids -----------------------------------------------------------

def test_wrong_kind_ids_422(client):
    d = [x["id"] for x in client.get("/drivers/").json()][:2]
    k = [x["id"] for x in client.get("/constructors/").json()][:2]
    assert client.post("/teams/evaluate", json=body(drivers=k, constructors=d)).status_code == 422
    r = client.post("/optimize", json={"rounds": ["18"], "budget": 100,
                                        "currentTeam": {"drivers": k, "constructors": d}})
    assert r.status_code == 422


def test_optimize_unknown_current_team_ids_422(client):
    r = client.post("/optimize", json={"rounds": ["18"], "budget": 100,
                                        "currentTeam": {"drivers": ["zzz"], "constructors": []}})
    assert r.status_code == 422
