from fastapi import APIRouter

from app.schemas.driver import Driver
from app.services.driver_loader import load_drivers_from_csv

router = APIRouter(prefix="/drivers", tags=["drivers"])


@router.get("/", response_model=list[Driver])
def get_drivers():
    # read per request so predictedPoints follows the loaded predictions
    return load_drivers_from_csv("../data/f1-fantasy-data/drivers.csv")
