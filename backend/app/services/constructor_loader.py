import logging

import pandas as pd

from app.helpers import teams
from app.schemas.constructor import Constructor
from app.services import prediction
from app.services.data_store import players
from app.services.driver_loader import season_points

log = logging.getLogger(__name__)


def load_constructors_from_csv(file_path: str) -> list[Constructor]:
    df = pd.read_csv(file_path)
    log.info("Loaded %d constructors from %s", len(df), file_path)

    known = players()
    points = season_points("constructorId")
    constructors = []
    for _, row in df.iterrows():
        p = known.get(str(row["player_id"]))
        constructors.append(Constructor(
            id=str(row["player_id"]),
            name=row["team_name"],
            code="",  # no short code in the data; the frontend falls back to the name
            avatarColor=teams.get(row["team_key"], "#FFFFFF"),
            price=row["price_m"],
            ownership=row["selected_by_pct"],
            fantasyPoints=row["fantasy_points_total"],
            # P50 of the next race, 0 while predictions aren't loaded
            predictedPoints=prediction.get_constructor_expected_points(row["team_key"]) or 0,
            championshipPoints=points.get(p.kaggle_id, 0) if p and p.kaggle_id is not None else 0,
        ))
    return constructors
