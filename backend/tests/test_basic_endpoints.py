"""Happy paths and response shapes of the read-only endpoints."""
import pytest

DRIVER_KEYS = {"id", "name", "number", "code", "team", "team_id", "avatarColor", "price",
               "ownership", "fantasyPoints", "predictedPoints", "championshipPoints"}
CONSTRUCTOR_KEYS = {"id", "name", "code", "avatarColor", "price", "ownership",
                    "fantasyPoints", "predictedPoints", "championshipPoints"}
ROW_KEYS = {"id", "kind", "floor", "expected", "ceiling", "ppm", "dnfChance", "qualiPos", "racePos"}


def test_root(client):
    r = client.get("/")
    assert r.status_code == 200
    assert "message" in r.json()


def test_upcoming_races(client):
    races = client.get("/races/upcoming").json()
    assert races
    for race in races:
        assert set(race) == {"round", "name", "date", "circuit", "location", "trackType"}
        assert race["trackType"] in ("street", "high_speed", "technical")
    rounds = [int(r["round"]) for r in races]
    assert rounds == sorted(rounds)


def test_races_list(client):
    r = client.get("/races/")
    assert r.status_code == 200
    assert {"id", "round", "name", "date", "circuit_id"} <= set(r.json()[0])


def test_drivers(client):
    drivers = client.get("/drivers/").json()
    assert len(drivers) > 10
    assert all(set(d) == DRIVER_KEYS for d in drivers)
    names = [d["name"] for d in drivers]
    assert len(names) == len(set(names))
    assert len({d["id"] for d in drivers}) == len(drivers)
    assert any(d["predictedPoints"] != 0 for d in drivers)


def test_drivers_only_active_seats(client):
    import pandas as pd
    df = pd.read_csv("../data/f1-fantasy-data/drivers.csv")
    active = set(df.loc[df["is_active_seat"] == True, "player_id"].astype(str))
    assert {d["id"] for d in client.get("/drivers/").json()} == active


def test_constructors(client):
    cons = client.get("/constructors/").json()
    assert len(cons) >= 10
    assert all(set(c) == CONSTRUCTOR_KEYS for c in cons)
    assert all(isinstance(c["predictedPoints"], int) for c in cons)


def test_predicted_points_are_zero_while_loading(loading_client):
    assert all(d["predictedPoints"] == 0 for d in loading_client.get("/drivers/").json())
    assert all(c["predictedPoints"] == 0 for c in loading_client.get("/constructors/").json())


def test_predictions_shape(client, rounds):
    rows = client.get("/predictions", params={"rounds": rounds[0]}).json()
    drivers = [r for r in rows if r["kind"] == "driver"]
    cons = [r for r in rows if r["kind"] == "constructor"]
    assert len(drivers) >= 20 and len(cons) >= 10
    for r in rows:
        assert set(r) == ROW_KEYS
        assert r["floor"] <= r["ceiling"]
    assert all(isinstance(r["dnfChance"], (int, float)) for r in rows)
    assert all(isinstance(r["qualiPos"], int) and isinstance(r["racePos"], int) for r in drivers)
    assert all(r["qualiPos"] is None and r["racePos"] is None for r in cons)


def test_prediction_ids_match_drivers_and_constructors(client, rounds):
    rows = client.get("/predictions", params={"rounds": rounds[0]}).json()
    ids = {r["id"] for r in rows}
    known = {d["id"] for d in client.get("/drivers/").json()} | {c["id"] for c in client.get("/constructors/").json()}
    assert ids <= known


def test_predictions_sum_over_rounds(client, rounds):
    one = {r["id"]: r for r in client.get("/predictions", params={"rounds": rounds[0]}).json()}
    two = {r["id"]: r for r in client.get("/predictions", params={"rounds": f"{rounds[0]},{rounds[1]}"}).json()}
    second = {r["id"]: r for r in client.get("/predictions", params={"rounds": rounds[1]}).json()}
    for pid, row in two.items():
        assert row["expected"] == pytest.approx(one[pid]["expected"] + second[pid]["expected"], abs=0.11)


def test_by_round(client, rounds):
    chosen = rounds[:3]
    data = client.get("/predictions/by-round", params={"rounds": ",".join(chosen)}).json()
    assert data
    totals = [d["total"] for d in data]
    assert totals == sorted(totals, reverse=True)
    for d in data:
        assert set(d) == {"id", "kind", "points", "total"}
        assert set(d["points"]) == set(chosen)
        assert all(isinstance(v, (int, float)) for v in d["points"].values())
        assert d["total"] == pytest.approx(sum(d["points"].values()), abs=0.11)


def test_by_round_uses_risk(client, rounds):
    def best(risk):
        return client.get("/predictions/by-round", params={"rounds": rounds[0], "risk": risk}).json()[0]["total"]
    assert best("floor") < best("expected") < best("ceiling")


def test_driver_prediction_for_round(client, rounds):
    season = client.get("/status").json()["rounds"] and "2026"
    r = client.get(f"/predictions/{season}/{rounds[0]}")
    assert r.status_code == 200
    first = r.json()[0]
    assert {"race_name", "date", "driver", "predictions", "fantasy_points"} <= set(first)
    one = client.get(f"/predictions/{season}/{rounds[0]}/{first['driver']}")
    assert one.status_code == 200 and one.json() == first
    assert client.get(f"/predictions/{season}/{rounds[0]}/nobody").status_code == 404
    assert client.get(f"/predictions/{season}/999").status_code == 404


def test_constructor_prediction_for_round(client, rounds):
    r = client.get(f"/constructor-predictions/2026/{rounds[0]}")
    assert r.status_code == 200
    first = r.json()[0]
    assert {"race_name", "date", "constructor", "drivers", "breakdown", "fantasy_points"} <= set(first)
    one = client.get(f"/constructor-predictions/2026/{rounds[0]}/{first['constructor']}")
    assert one.status_code == 200 and one.json() == first
    assert client.get(f"/constructor-predictions/2026/{rounds[0]}/nobody").status_code == 404
    assert client.get("/constructor-predictions/2026/999").status_code == 404


@pytest.mark.parametrize("kind", ["drivers", "constructors"])
def test_stats(client, rounds, kind):
    data = client.get(f"/stats/{kind}", params={"round": rounds[0]}).json()
    assert data[-1]["id"] == "grid-average"
    assert sum(1 for d in data if d["id"] == "grid-average") == 1
    first = data[0]
    assert set(first) == {"id", "code", "ratings", "season", "trackAvg", "recentFinishes"}
    assert set(first["ratings"]) == {"quali", "race", "form", "reliability", "overtaking", "trackFit"}
    assert all(0 <= v <= 100 for v in first["ratings"].values())
    assert {"points", "wins", "podiums", "avgQuali", "avgFinish", "avgGained", "dnfs",
            "avgPitStop", "fantasyPoints", "fantasyPpm"} == set(first["season"])


def test_stats_ids_match_players(client, rounds):
    ids = {d["id"] for d in client.get("/stats/drivers", params={"round": rounds[0]}).json()}
    assert {d["id"] for d in client.get("/drivers/").json()} <= ids


def test_stats_work_without_predictions(loading_client):
    assert loading_client.get("/stats/drivers", params={"round": 18}).status_code == 200


def test_stats_unknown_round_404(client):
    assert client.get("/stats/drivers", params={"round": 999}).status_code == 404
    assert client.get("/stats/constructors", params={"round": 999}).status_code == 404


def test_stats_round_required_and_int(client):
    assert client.get("/stats/drivers").status_code == 422
    assert client.get("/stats/drivers", params={"round": "x"}).status_code == 422


def test_teammates(client):
    data = client.get("/stats/teammates").json()
    assert data
    for t in data:
        assert set(t) == {"constructorId", "drivers", "races", "quali", "race", "points",
                          "avgQuali", "avgFinish", "dnfs"}
        assert len(t["drivers"]) == len(t["quali"]) == len(t["points"]) == 2
