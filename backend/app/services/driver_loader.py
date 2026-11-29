import logging

import pandas as pd

from app.helpers import teams
from app.schemas.driver import Driver
from app.services import prediction
from app.services.data_store import players
from app.services.freeze import read_kaggle, season

log = logging.getLogger(__name__)


def season_points(id_column: str) -> dict[int, int]:
    """Race points this season from the Kaggle results, per driverId or constructorId."""
    races = read_kaggle("races.csv")
    races = races[races["year"] == season()][["raceId"]]
    res = read_kaggle("results.csv").merge(races, on="raceId")
    return res.groupby(id_column)["points"].sum().round().astype(int).to_dict()


def load_drivers_from_csv(file_path: str) -> list[Driver]:
    """Active seats only, so a driver who changed team is listed once."""
    df = pd.read_csv(file_path)
    df = df[df["is_active_seat"] == True]
    log.info("Loaded %d active drivers from %s", len(df), file_path)

    known = players()
    points = season_points("driverId")
    drivers = []
    for _, row in df.iterrows():
        player_id = str(row["player_id"])
        p = known.get(player_id)
        code = (p.code if p and p.code else None) or str(row["driver_code"])
        drivers.append(Driver(
            id=player_id,
            name=str(row["driver_name"]),
            number=int(row["driver_number"]),
            code=code,
            team=str(row["team_name"]),
            team_id=str(row["team_id"]),
            avatarColor=teams.get(row["team_key"], "#FFFFFF"),
            price=row["price_m"],
            ownership=row["selected_by_pct"],
            fantasyPoints=row["fantasy_points_total"],
            # P50 of the next race, 0 while predictions aren't loaded
            predictedPoints=(prediction.get_expected_points(p.key) if p else None) or 0,
            championshipPoints=points.get(p.kaggle_id, 0) if p else 0,
        ))
    return drivers
