from typing import Literal

from pydantic import BaseModel, Field, field_validator

Risk = Literal["floor", "expected", "ceiling"]
RISKS = ("floor", "expected", "ceiling")


class Settings(BaseModel):
    rounds: list[str] = Field(min_length=1, max_length=10)
    risk: Risk = "expected"
    form: float = Field(0, ge=0, le=100)
    track: float = Field(0, ge=0, le=100)
    dnf: float = Field(0, ge=0, le=100)


class UpcomingRace(BaseModel):
    round: str
    name: str
    date: str
    circuit: str
    location: str
    trackType: Literal["street", "high_speed", "technical"]


class PredictionRow(BaseModel):
    id: str
    kind: Literal["driver", "constructor"]
    floor: float
    expected: float
    ceiling: float
    ppm: float
    dnfChance: float | None
    qualiPos: int | None
    racePos: int | None


class TeamSelection(BaseModel):
    drivers: list[str] = Field(max_length=5)
    constructors: list[str] = Field(max_length=2)

    @field_validator("drivers", "constructors")
    @classmethod
    def _unique(cls, ids: list[str]) -> list[str]:
        if len(set(ids)) != len(ids):
            raise ValueError("ids must be unique")
        return ids


class EvaluateRequest(Settings, TeamSelection):
    drs: str | None = None


class OptimizeRequest(Settings):
    budget: float = Field(gt=0, le=200)
    currentTeam: TeamSelection | None = None
    freeTransfers: int = Field(0, ge=0, le=3)
    maxTransfers: int | None = Field(None, ge=0, le=7)
    locked: list[str] = Field(default_factory=list, max_length=7)  # players the result must keep


class UpgradeRequest(EvaluateRequest):
    budget: float = Field(gt=0, le=200)