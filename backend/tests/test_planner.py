"""Settings, evaluate and optimize."""
import pytest


def rows(client, **params):
    return {r["id"]: r for r in client.get("/predictions", params=params).json()}


def prices(client):
    p = {d["id"]: d["price"] for d in client.get("/drivers/").json()}
    p |= {c["id"]: c["price"] for c in client.get("/constructors/").json()}
    return p


def base(rounds, **extra):
    return {"rounds": rounds[:2], **extra}


# ---- settings -------------------------------------------------------------

def test_dnf_setting_lowers_points(client, rounds):
    a = rows(client, rounds=rounds[0], dnf=0)
    b = rows(client, rounds=rounds[0], dnf=100)
    assert all(b[i]["expected"] <= a[i]["expected"] for i in a)
    assert any(b[i]["expected"] < a[i]["expected"] for i in a)


@pytest.mark.parametrize("setting", ["form", "track"])
def test_form_and_track_change_points(client, rounds, setting):
    a = rows(client, rounds=rounds[0])
    b = rows(client, rounds=rounds[0], **{setting: 100})
    assert any(a[i]["expected"] != b[i]["expected"] for i in a)


def test_ppm_follows_risk(client, rounds):
    p = prices(client)
    for risk in ("floor", "expected", "ceiling"):
        for pid, r in rows(client, rounds=rounds[0], risk=risk).items():
            assert r["ppm"] == pytest.approx(r[risk] / p[pid], abs=0.01)


def test_risk_default_is_expected(client, rounds):
    assert rows(client, rounds=rounds[0]) == rows(client, rounds=rounds[0], risk="expected")


# ---- evaluate -------------------------------------------------------------

def pick_team(client, rounds):
    r = rows(client, rounds=",".join(rounds[:2]))
    drivers = [i for i, x in r.items() if x["kind"] == "driver"][:5]
    cons = [i for i, x in r.items() if x["kind"] == "constructor"][:2]
    return r, drivers, cons


def test_evaluate_totals(client, rounds):
    r, drivers, cons = pick_team(client, rounds)
    drs = drivers[2]
    res = client.post("/teams/evaluate", json=base(rounds, drivers=drivers, constructors=cons, drs=drs))
    assert res.status_code == 200
    body = res.json()
    assert set(body) == {"cost", "floor", "expected", "ceiling", "drs"}
    assert body["drs"] == drs
    for k in ("floor", "expected", "ceiling"):
        assert body[k] == pytest.approx(sum(r[i][k] for i in drivers + cons) + r[drs][k], abs=0.15)
    p = prices(client)
    assert body["cost"] == pytest.approx(sum(p[i] for i in drivers + cons), abs=0.05)


def test_evaluate_without_drs(client, rounds):
    r, drivers, cons = pick_team(client, rounds)
    body = client.post("/teams/evaluate", json=base(rounds, drivers=drivers, constructors=cons)).json()
    assert body["drs"] is None
    assert body["expected"] == pytest.approx(sum(r[i]["expected"] for i in drivers + cons), abs=0.15)


def test_evaluate_drs_must_be_in_team(client, rounds):
    r, drivers, cons = pick_team(client, rounds)
    outsider = next(i for i, x in r.items() if x["kind"] == "driver" and i not in drivers)
    body = client.post("/teams/evaluate", json=base(rounds, drivers=drivers, constructors=cons, drs=outsider)).json()
    assert body["drs"] is None


def test_evaluate_partial_and_empty_team(client, rounds):
    body = client.post("/teams/evaluate", json=base(rounds, drivers=[], constructors=[])).json()
    assert body["cost"] == 0 and body["expected"] == 0


def test_evaluate_unknown_player_422(client, rounds):
    res = client.post("/teams/evaluate", json=base(rounds, drivers=["nope"], constructors=[]))
    assert res.status_code == 422


# ---- optimize -------------------------------------------------------------

def optimize(client, rounds, **extra):
    return client.post("/optimize", json=base(rounds, **extra))


def test_optimize_basic(client, rounds):
    res = optimize(client, rounds, budget=100)
    assert res.status_code == 200
    body = res.json()
    assert set(body) == {"drivers", "constructors", "drs", "points"}
    assert len(body["drivers"]) == 5 and len(set(body["drivers"])) == 5
    assert len(body["constructors"]) == 2 and len(set(body["constructors"])) == 2
    assert body["drs"] in body["drivers"]
    p = prices(client)
    assert sum(p[i] for i in body["drivers"] + body["constructors"]) <= 100 + 1e-6
    ev = client.post("/teams/evaluate", json=base(rounds, drivers=body["drivers"],
                                                  constructors=body["constructors"], drs=body["drs"])).json()
    assert body["points"] == pytest.approx(ev["expected"], abs=0.15)


def test_optimize_tighter_budget_not_better(client, rounds):
    rich = optimize(client, rounds, budget=200).json()["points"]
    poor = optimize(client, rounds, budget=90).json()["points"]
    assert poor <= rich


def test_optimize_follows_risk(client, rounds):
    floor = optimize(client, rounds, budget=100, risk="floor").json()["points"]
    ceil = optimize(client, rounds, budget=100, risk="ceiling").json()["points"]
    assert floor < ceil


def test_optimize_no_feasible_team(client, rounds):
    res = optimize(client, rounds, budget=0.1)
    assert res.status_code == 422
    assert res.json() == {"error": "No team fits the budget"}


@pytest.fixture
def current(client, rounds):
    _, drivers, cons = pick_team(client, rounds)
    return {"drivers": drivers, "constructors": cons}


def count_changes(current, body):
    return (len(set(current["drivers"]) - set(body["drivers"]))
            + len(set(current["constructors"]) - set(body["constructors"])))


@pytest.mark.parametrize("free", [0, 1, 2, 3])
def test_optimize_transfers_penalty(client, rounds, current, free):
    body = optimize(client, rounds, budget=150, currentTeam=current, freeTransfers=free).json()
    assert {"currentPoints", "penaltyPoints", "transfers"} <= set(body)
    changes = count_changes(current, body)
    assert len(body["transfers"]) == changes
    assert body["penaltyPoints"] == 10 * max(0, changes - free)
    ev = client.post("/teams/evaluate", json=base(rounds, drivers=body["drivers"],
                                                  constructors=body["constructors"], drs=body["drs"])).json()
    assert body["points"] == pytest.approx(ev["expected"] - body["penaltyPoints"], abs=0.15)


def test_optimize_transfers_list_is_consistent(client, rounds, current):
    body = optimize(client, rounds, budget=150, currentTeam=current).json()
    new = {"driver": set(body["drivers"]), "constructor": set(body["constructors"])}
    old = {"driver": set(current["drivers"]), "constructor": set(current["constructors"])}
    for t in body["transfers"]:
        assert set(t) == {"kind", "out", "in"}
        assert t["out"] in old[t["kind"]] and t["out"] not in new[t["kind"]]
        assert t["in"] in new[t["kind"]] and t["in"] not in old[t["kind"]]


@pytest.mark.parametrize("cap", [0, 1, 2, 3])
def test_optimize_respects_max_transfers(client, rounds, current, cap):
    res = optimize(client, rounds, budget=200, currentTeam=current, freeTransfers=3, maxTransfers=cap)
    if res.status_code == 422:
        return
    body = res.json()
    assert count_changes(current, body) <= cap
    assert len(body["transfers"]) <= cap


def test_optimize_zero_transfers_keeps_team(client, rounds, current):
    p = prices(client)
    budget = sum(p[i] for i in current["drivers"] + current["constructors"]) + 0.5
    body = optimize(client, rounds, budget=budget, currentTeam=current, maxTransfers=0).json()
    assert set(body["drivers"]) == set(current["drivers"])
    assert set(body["constructors"]) == set(current["constructors"])
    assert body["transfers"] == [] and body["penaltyPoints"] == 0
    assert body["points"] == body["currentPoints"]


def test_optimize_never_worse_than_current(client, rounds, current):
    body = optimize(client, rounds, budget=150, currentTeam=current, freeTransfers=1).json()
    assert body["points"] >= body["currentPoints"] - 0.15


def test_optimize_without_current_team_has_no_transfer_keys(client, rounds):
    body = optimize(client, rounds, budget=100, freeTransfers=2).json()
    assert "transfers" not in body and "penaltyPoints" not in body


# ---- locked players -------------------------------------------------------

def test_optimize_keeps_locked_players(client, rounds):
    r = rows(client, rounds=",".join(rounds[:2]))
    worst_d = min((i for i, x in r.items() if x["kind"] == "driver"), key=lambda i: r[i]["expected"])
    worst_c = min((i for i, x in r.items() if x["kind"] == "constructor"), key=lambda i: r[i]["expected"])
    body = optimize(client, rounds, budget=150, locked=[worst_d, worst_c]).json()
    assert worst_d in body["drivers"] and worst_c in body["constructors"]
    free = optimize(client, rounds, budget=150).json()
    assert body["points"] <= free["points"]


def test_optimize_transfers_keep_locked(client, rounds, current):
    locked = current["drivers"][:2]
    body = optimize(client, rounds, budget=150, currentTeam=current, freeTransfers=3, locked=locked).json()
    assert set(locked) <= set(body["drivers"])
    assert all(t["out"] not in locked for t in body["transfers"])


def test_optimize_locked_must_be_in_current_team(client, rounds, current):
    r = rows(client, rounds=",".join(rounds[:2]))
    outsider = next(i for i, x in r.items() if x["kind"] == "driver" and i not in current["drivers"])
    res = optimize(client, rounds, budget=150, currentTeam=current, locked=[outsider])
    assert res.status_code == 422


def test_optimize_locked_unknown_or_too_many_422(client, rounds):
    assert optimize(client, rounds, budget=150, locked=["nope"]).status_code == 422
    r = rows(client, rounds=",".join(rounds[:2]))
    cons = [i for i, x in r.items() if x["kind"] == "constructor"][:3]
    assert optimize(client, rounds, budget=200, locked=cons).status_code == 422


# ---- upgrades -------------------------------------------------------------

def test_upgrades_add_points_and_fit_budget(client, rounds, current):
    r = rows(client, rounds=",".join(rounds[:2]))
    p = prices(client)
    team = current["drivers"] + current["constructors"]
    budget = sum(p[i] for i in team) + 3
    res = client.post("/teams/upgrades", json=base(rounds, **current, budget=budget))
    assert res.status_code == 200
    ups = res.json()
    assert [u["gain"] for u in ups] == sorted((u["gain"] for u in ups), reverse=True)
    for u in ups:
        assert set(u) == {"kind", "out", "in", "gain", "priceChange"}
        assert u["out"] in team and u["in"] not in team
        assert u["gain"] > 0
        assert u["gain"] == pytest.approx(r[u["in"]]["expected"] - r[u["out"]]["expected"], abs=0.15)
        assert p[u["in"]] - p[u["out"]] <= 3 + 1e-6
    assert all(sum(u["out"] == o for u in ups) <= 3 for o in team)


def test_upgrades_drs_counts_double(client, rounds, current):
    drs = current["drivers"][0]
    ups = client.post("/teams/upgrades", json=base(rounds, **current, drs=drs, budget=200)).json()
    r = rows(client, rounds=",".join(rounds[:2]))
    for u in ups:
        if u["out"] == drs:
            assert u["gain"] == pytest.approx(2 * (r[u["in"]]["expected"] - r[drs]["expected"]), abs=0.25)


def test_upgrades_unknown_player_422(client, rounds):
    res = client.post("/teams/upgrades", json=base(rounds, drivers=["nope"], constructors=[], budget=100))
    assert res.status_code == 422
