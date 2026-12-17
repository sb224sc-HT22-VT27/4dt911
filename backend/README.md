# OptiGrid backend

FastAPI service that serves F1 Fantasy data, ML predictions and the team optimizer.

## Run

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Run it from `backend/`: the data paths (`../data/...`) are relative. Docs at http://localhost:8000/docs.
CORS allows any `localhost` / `127.0.0.1` port.

### MLflow environment variables

Predictions come from models stored in MLflow (DagsHub). Set these before starting (names only, ask a teammate for the values):

- `MLFLOW_TRACKING_URI` (optional, there is a default)
- `MLFLOW_TRACKING_USERNAME`
- `MLFLOW_TRACKING_PASSWORD`

## /status

The server starts immediately and loads predictions in a background thread.

| `predictions` | Meaning |
|---|---|
| `loading` | Nothing yet. Prediction endpoints return 503. |
| `ready` | Fresh predictions from MLflow (`source: "mlflow"`). |
| `cached` | Served from the disk cache (`source: "disk"`), or MLflow failed but old data is kept. |
| `failed` | MLflow failed and there is no cache. Prediction endpoints return 503. |

The response also has `updatedAt`, `error` and `rounds` (rounds that have predictions).

## Disk cache

After a successful MLflow load, predictions are saved to `backend/cache/predictions.json` (written atomically).
On startup that file is loaded first, so the API can answer while MLflow is still loading (status `cached`).
A missing or corrupt file is ignored. Delete the file to force a clean start.

## Tests

```bash
pip install -r requirements-dev.txt
python -m pytest -q
```

No network or MLflow needed: the tests use a fake model and a temporary cache file.
If `mlflow` is not installed, `tests/conftest.py` falls back to the small stub in `tests/stubs/`, so the tests run without MLflow.

## Endpoints

Prediction settings (query for GET, body fields for POST): `rounds` (1-10 upcoming round numbers, unique; GET as `13,14`),
`risk` (`floor|expected|ceiling`, default `expected`), `form`, `track`, `dnf` (0-100, default 0).

| Method | Path | Params / body | Response | Errors |
|---|---|---|---|---|
| GET | `/` | | welcome message | |
| GET | `/status` | | loading state (see above) | |
| GET | `/drivers/` | | active drivers with price, ownership, `predictedPoints` | |
| GET | `/constructors/` | | constructors, same idea | |
| GET | `/races/` | | upcoming races (raw schedule) | |
| GET | `/races/upcoming` | | `[{round, name, date, circuit, location, trackType}]` | |
| GET | `/predictions` | settings | one row per driver/constructor: `{id, kind, floor, expected, ceiling, ppm, dnfChance, qualiPos, racePos}` | 422, 503 |
| GET | `/predictions/by-round` | settings | `[{id, kind, points: {round: pts}, total}]`, best total first | 422, 503 |
| GET | `/predictions/{season}/{round}[/{driver}]` | | raw driver predictions | 404 |
| GET | `/constructor-predictions/{season}/{round}[/{team}]` | | raw constructor predictions | 404 |
| GET | `/stats/drivers` | `round` | per-player stats and ratings, last entry `grid-average` | 404, 422 |
| GET | `/stats/constructors` | `round` | same for constructors | 404, 422 |
| GET | `/stats/teammates` | | teammate head-to-heads | |
| POST | `/teams/evaluate` | settings + `drivers` (max 5), `constructors` (max 2), `drs` (optional) | `{cost, floor, expected, ceiling, drs}`, DRS driver counts double | 422, 503 |
| POST | `/teams/upgrades` | evaluate body + `budget` (>0, <=200) | `[{kind, out, in, gain, priceChange}]`: single swaps that add points and fit the budget, best first, max 3 per team player (DRS stays on the slot) | 422, 503 |
| POST | `/optimize` | settings + `budget` (>0, <=200), `currentTeam` (`{drivers, constructors}`), `freeTransfers` (0-3), `maxTransfers` (0-7 or null), `locked` (ids the result must keep, must be in `currentTeam` when given) | `{drivers, constructors, drs, points}`; with `currentTeam` also `currentPoints, penaltyPoints, transfers: [{kind, out, in}]` (10 points per transfer beyond the free ones) | 422, 503 |

Error shapes:

- 503 `{"detail": "Predictions are still loading"}` (or `"... are unavailable"` when failed)
- 422 FastAPI/pydantic `{"detail": ...}` for bad settings, unknown, duplicate or non-upcoming rounds, unknown or wrong-kind player ids
- 422 `{"error": "No team fits the budget"}` from `/optimize`
- 404 for unknown rounds in `/stats` and the per-round prediction endpoints
