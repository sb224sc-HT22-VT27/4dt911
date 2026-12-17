// src/api/fantasyApi.ts
import { ENDPOINTS } from './endpoints';
import type {
    BackendStatus,
    CardItem,
    Constructor,
    Driver,
    OptimizeResult,
    Params,
    PlayerStats,
    Prediction,
    Race,
    RoundPoints,
    TeammateStats,
    TeamEvaluation,
    TransferSettings,
    Upgrade,
} from '../types/f1';

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
    let res: Response;
    try {
        res = await fetch(url, init);
    } catch {
        throw new Error(`Could not reach ${new URL(url).origin}. Is the server running?`);
    }
    if (!res.ok) {
        // Show the backend's own message when it sends one, e.g. {"detail": "Predictions are still loading"}
        const body = await res.json().catch(() => null);
        const detail = typeof body?.detail === 'string' ? body.detail : body?.error;
        throw new Error(`${new URL(url).pathname} failed (${res.status})${detail ? `: ${detail}` : ''}`);
    }
    return res.json();
}

const postJson = <T>(url: string, body: unknown) =>
    getJson<T>(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const paramsBody = (rounds: string[], params: Params) => ({ rounds, ...params });

export const fetchDrivers = () => getJson<Driver[]>(ENDPOINTS.drivers);
export const fetchConstructors = () => getJson<Constructor[]>(ENDPOINTS.constructors);
export const fetchUpcomingRaces = () => getJson<Race[]>(ENDPOINTS.upcomingRaces);
export const fetchStatus = () => getJson<BackendStatus>(ENDPOINTS.status);

const settingsQuery = (rounds: string[], params: Params) =>
    new URLSearchParams({
        rounds: rounds.join(','),
        risk: params.risk,
        form: String(params.form),
        track: String(params.track),
        dnf: String(params.dnf),
    });

export const fetchPredictions = (rounds: string[], params: Params) =>
    getJson<Prediction[]>(`${ENDPOINTS.predictions}?${settingsQuery(rounds, params)}`);

// Points per race (for the chosen risk) for the race planner
export const fetchPredictionsByRound = (rounds: string[], params: Params) =>
    getJson<RoundPoints[]>(`${ENDPOINTS.predictionsByRound}?${settingsQuery(rounds, params)}`);

// Extra stats entry with the grid averages; it has no roster player, so toCards never turns it into a card
export const GRID_AVERAGE_ID = 'grid-average';

export const fetchStats = (kind: 'driver' | 'constructor', round: string) =>
    getJson<PlayerStats[]>(`${kind === 'driver' ? ENDPOINTS.driverStats : ENDPOINTS.constructorStats}?round=${round}`);

export const evaluateTeam = (
    drivers: string[],
    constructors: string[],
    drs: string | null,
    rounds: string[],
    params: Params
) => postJson<TeamEvaluation>(ENDPOINTS.evaluateTeam, { drivers, constructors, drs, ...paramsBody(rounds, params) });

export const fetchTeammates = () => getJson<TeammateStats[]>(ENDPOINTS.teammates);

// Pass transfer settings to get the best transfers from the current team instead of a whole new team.
// Locked players are always kept in the result.
export const optimizeTeam = (
    budget: number,
    rounds: string[],
    params: Params,
    locked: string[],
    transfers?: TransferSettings
) => postJson<OptimizeResult>(ENDPOINTS.optimize, { budget, locked, ...paramsBody(rounds, params), ...transfers });

// Single swaps that add points and fit the budget, best first
export const fetchUpgrades = (
    drivers: string[],
    constructors: string[],
    drs: string | null,
    budget: number,
    rounds: string[],
    params: Params
) => postJson<Upgrade[]>(ENDPOINTS.teamUpgrades, { drivers, constructors, drs, budget, ...paramsBody(rounds, params) });

// Joins roster, predictions and stats by player id. Players without a prediction aren't selectable.
export function toCards(
    roster: (Driver | Constructor)[],
    kind: 'driver' | 'constructor',
    predictions: Prediction[],
    stats: PlayerStats[]
): CardItem[] {
    const predById = new Map(predictions.filter((p) => p.kind === kind).map((p) => [p.id, p]));
    const statsById = new Map(stats.map((s) => [s.id, s]));

    return roster
        .filter((r) => predById.has(r.id))
        .map((r) => {
            const pred = predById.get(r.id)!;
            const s = statsById.get(r.id);
            const driver = kind === 'driver' ? (r as Driver) : null;
            return {
                id: r.id,
                kind,
                name: r.name,
                code: s?.code || r.code || r.name.slice(0, 3).toUpperCase(),
                number: driver?.number,
                team: driver ? driver.team : 'Constructor',
                price: Number(r.price),
                ownership: Number(r.ownership),
                avatarColor: r.avatarColor || '#2dd4bf',
                floor: pred.floor,
                expectedPoints: pred.expected,
                ceiling: pred.ceiling,
                ppm: pred.ppm,
                dnfChance: pred.dnfChance,
                qualiPos: pred.qualiPos,
                racePos: pred.racePos,
                ratings: s?.ratings,
                season: s?.season,
                trackAvg: s?.trackAvg,
                recentFinishes: s?.recentFinishes,
            };
        });
}
