from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse

from app.api.deps import check_settings
from app.schemas.planner import EvaluateRequest, OptimizeRequest, UpgradeRequest
from app.services import optimizer

router = APIRouter(tags=["teams"])


@router.post("/teams/evaluate")
def evaluate_team(req: EvaluateRequest):
    check_settings(req)
    try:
        return optimizer.evaluate(req)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))


@router.post("/teams/upgrades")
def team_upgrades(req: UpgradeRequest):
    check_settings(req)
    try:
        return optimizer.upgrades(req)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))


@router.post("/optimize")
def optimize(req: OptimizeRequest):
    check_settings(req)
    try:
        if req.currentTeam:
            optimizer.check_team(req.currentTeam.drivers, req.currentTeam.constructors)
        optimizer.check_locked(req)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    result = optimizer.best_team(req)
    if result is None:
        return JSONResponse(status_code=422, content={"error": "No team fits the budget"})
    return result