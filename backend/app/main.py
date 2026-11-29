import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

from app.api.routes import driver, constructor, constructor_prediction, races, prediction, stats, teams
from app.services import prediction_store
from app.services.prediction import load_in_background

log = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Serve right away: use the disk cache if there is one, then refresh from MLflow
    # in a background thread (see GET /status).
    prediction_store.load_from_disk()
    threading.Thread(target=load_in_background, name="prediction-loader", daemon=True).start()
    yield


app = FastAPI(title="F1 Fantasy API", version="1.0.0", lifespan=lifespan)

# Any localhost port is fine for the dev server; no cookies are used so credentials stay off.
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(driver.router)
app.include_router(constructor.router)
app.include_router(races.router)
app.include_router(prediction.router)
app.include_router(constructor_prediction.router)
app.include_router(stats.router)
app.include_router(teams.router)



@app.get("/")
def root():
    return {"message": "Welcome to the F1 Fantasy API!"}


@app.get("/status")
def status():
    """loading | ready (fresh from MLflow) | cached (from disk) | failed."""
    return prediction_store.status()
