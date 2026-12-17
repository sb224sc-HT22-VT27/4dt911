"""Team evaluation and best-team search (5 drivers + 2 constructors, best driver = DRS)."""
from bisect import bisect_right
from itertools import combinations, zip_longest

from app.schemas.planner import RISKS, EvaluateRequest, OptimizeRequest, UpgradeRequest
from app.services import data_store, scoring

SWAP_PENALTY = 10


def check_team(drivers: list[str], constructors: list[str]) -> None:
    """ValueError for unknown ids or ids listed under the wrong kind."""
    P = data_store.players()
    unknown = [i for i in drivers + constructors if i not in P]
    if unknown:
        raise ValueError(f"Unknown player ids: {unknown}")
    wrong = [i for i in drivers if P[i].kind != "driver"] + [i for i in constructors if P[i].kind != "constructor"]
    if wrong:
        raise ValueError(f"Wrong player kind for ids: {wrong}")


def check_locked(req: OptimizeRequest) -> None:
    """ValueError when the locked players can't all be in one team."""
    P = data_store.players()
    unknown = [i for i in req.locked if i not in P]
    if unknown:
        raise ValueError(f"Unknown player ids: {unknown}")
    if sum(P[i].kind == "driver" for i in req.locked) > 5 or sum(P[i].kind == "constructor" for i in req.locked) > 2:
        raise ValueError("At most 5 drivers and 2 constructors can be locked")
    if req.currentTeam:
        team = set(req.currentTeam.drivers + req.currentTeam.constructors)
        if not set(req.locked) <= team:
            raise ValueError("Locked players must be in the current team")


def evaluate(req: EvaluateRequest) -> dict:
    P = data_store.players()
    check_team(req.drivers, req.constructors)
    ids = req.drivers + req.constructors
    rows = {r.id: r for r in scoring.all_rows(req)}
    tot = {k: sum(getattr(rows[i], k) for i in ids if i in rows) for k in RISKS}
    drs = req.drs if req.drs in req.drivers else None
    if drs in rows:
        for k in RISKS:
            tot[k] += getattr(rows[drs], k)
    return {"cost": round(sum(P[i].price for i in ids), 1),
            **{k: round(v, 1) for k, v in tot.items()}, "drs": drs}


def best_team(req: OptimizeRequest) -> dict | None:
    P = data_store.players()
    rows = {r.id: r for r in scoring.all_rows(req)}
    cur = req.currentTeam
    cur_d = list(cur.drivers) if cur else []
    cur_c = list(cur.constructors) if cur else []

    def val(pid: str) -> float:
        return getattr(rows[pid], req.risk) if pid in rows else 0.0

    lock_d = {i for i in req.locked if P[i].kind == "driver"}
    lock_c = {i for i in req.locked if P[i].kind == "constructor"}

    def pool(kind: str, current: list[str]):
        return [(p.id, round(p.price * 10), val(p.id)) for p in P.values()
                if p.kind == kind and (p.id in rows or p.id in current or p.id in req.locked)]

    drivers, cons = pool("driver", cur_d), pool("constructor", cur_c)
    budget = round(req.budget * 10)  # tenths of a million, avoids float drift

    # constructor pairs, grouped by how many current constructors they swap out;
    # per group: costs ascending + best points among pairs up to that cost
    cset = set(cur_c)
    raw: dict[int, list] = {}
    for a, b in combinations(cons, 2):
        if not lock_c <= {a[0], b[0]}:
            continue
        raw.setdefault(len(cset - {a[0], b[0]}), []).append((a[1] + b[1], a[2] + b[2], (a[0], b[0])))
    groups = {}
    for out_c, items in raw.items():
        items.sort(key=lambda t: t[0])
        costs, bests, run = [], [], None
        for cost, pts, ids in items:
            if run is None or pts > run[0]:
                run = (pts, ids)
            costs.append(cost)
            bests.append(run)
        groups[out_c] = (costs, bests)

    dset, free, cap = set(cur_d), req.freeTransfers, req.maxTransfers
    best = None
    for combo in combinations(drivers, 5):
        if not lock_d <= {d[0] for d in combo}:
            continue
        dcost = sum(d[1] for d in combo)
        if dcost > budget:
            continue
        vals = [d[2] for d in combo]
        dpts = sum(vals) + max(vals)  # DRS: best driver counts double
        out_d = len(dset - {d[0] for d in combo})
        for out_c, (costs, bests) in groups.items():
            i = bisect_right(costs, budget - dcost) - 1
            if i < 0:
                continue
            swaps = out_d + out_c
            if cap is not None and swaps > cap:
                continue
            pen = SWAP_PENALTY * max(0, swaps - free) if cur else 0
            cpts, pair = bests[i]
            total = dpts + cpts - pen
            if best is None or total > best[0]:
                best = (total, [d[0] for d in combo], list(pair), pen)
    if best is None:
        return None

    total, new_d, new_c, pen = best
    result = {"drivers": new_d, "constructors": new_c,
              "drs": max(new_d, key=val), "points": round(total, 1)}
    if cur:
        cur_pts = sum(val(i) for i in cur_d + cur_c) + (max(val(i) for i in cur_d) if cur_d else 0)
        transfers = []
        for kind, old, new in (("driver", cur_d, new_d), ("constructor", cur_c, new_c)):
            outs = [i for i in old if i not in new]
            ins = [i for i in new if i not in old]
            transfers += [{"kind": kind, "out": o, "in": i} for o, i in zip_longest(outs, ins)]
        result |= {"currentPoints": round(cur_pts, 1), "penaltyPoints": pen, "transfers": transfers}
    return result

def upgrades(req: UpgradeRequest, per_player: int = 3) -> list[dict]:
    """Single swaps that add points and fit the remaining budget, best first (max 3 per team player)."""
    P = data_store.players()
    check_team(req.drivers, req.constructors)
    rows = {r.id: r for r in scoring.all_rows(req)}
    team = req.drivers + req.constructors
    left = round(req.budget * 10) - sum(round(P[i].price * 10) for i in team)
    drs = req.drs if req.drs in req.drivers else None

    def val(pid: str) -> float:
        return getattr(rows[pid], req.risk) if pid in rows else 0.0

    result = []
    for out in team:
        options = []
        for p in P.values():
            if p.kind != P[out].kind or p.id in team or p.id not in rows:
                continue
            if round(p.price * 10) > left + round(P[out].price * 10):
                continue
            gain = (val(p.id) - val(out)) * (2 if out == drs else 1)  # DRS stays on the slot
            if gain > 0:
                options.append({"kind": p.kind, "out": out, "in": p.id, "gain": round(gain, 1),
                                "priceChange": round(p.price - P[out].price, 1)})
        result += sorted(options, key=lambda u: -u["gain"])[:per_player]
    return sorted(result, key=lambda u: -u["gain"])
