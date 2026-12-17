// src/types/f1.ts

// Roster shapes returned by the FastAPI backend
export interface Driver {
    id: string;
    name: string;
    number: number;
    code: string;
    team: string;
    team_id: string;
    avatarColor: string;
    price: number;
    ownership: number;
    fantasyPoints: number;
    predictedPoints: number;
    championshipPoints: number;
}

export interface Constructor {
    id: string;
    name: string;
    code: string;
    price: number;
    avatarColor: string;
    ownership: number;
    fantasyPoints: number;
    predictedPoints: number;
    championshipPoints: number;
}

export type Risk = 'floor' | 'expected' | 'ceiling';
export type Horizon = 1 | 3;

export interface SavedTeam {
    drivers: (string | null)[];
    constructors: (string | null)[];
    drs: string | null;
}
export type ItemKind = 'driver' | 'constructor';
export type TrackType = 'street' | 'high_speed' | 'technical';

// User controlled settings, sliders go from 0 to 100
export interface Params {
    risk: Risk;
    form: number;
    track: number;
    dnf: number;
}

export const DEFAULT_PARAMS: Params = { risk: 'expected', form: 0, track: 0, dnf: 0 };

// Responses from the endpoints in API_ENDPOINTS.md
export interface Race {
    round: string;
    name: string;
    date: string;
    location: string;
    trackType: TrackType;
}

export interface Prediction {
    id: string;
    kind: ItemKind;
    floor: number;
    expected: number;
    ceiling: number;
    ppm: number;
    dnfChance?: number;
    qualiPos?: number;
    racePos?: number;
}

export interface RoundPoints {
    id: string;
    kind: ItemKind;
    points: Record<string, number | null>;
    total: number;
}

export interface Ratings {
    quali: number;
    race: number;
    form: number;
    reliability: number;
    overtaking: number;
    trackFit: number;
}

export interface SeasonStats {
    wins: number;
    podiums: number;
    points: number;
    avgQuali: number | null;
    avgFinish: number | null;
    dnfs: number;
    avgGained: number;
    avgPitStop: number | null;
    fantasyPoints?: number;
    fantasyPpm?: number;
}

export interface RecentFinish {
    race: string;
    position: number;
    dnf: boolean;
}

export interface PlayerStats {
    id: string;
    code: string | null;
    ratings: Ratings;
    season: SeasonStats;
    trackAvg: number | null;
    recentFinishes: RecentFinish[];
}

export interface TeamEvaluation {
    cost: number;
    floor: number;
    expected: number;
    ceiling: number;
    drs: string | null;
}

export interface Transfer {
    kind: ItemKind;
    out: string | null;
    in: string;
}

export interface OptimizeResult {
    drivers: string[];
    constructors: string[];
    drs: string;
    points: number;
    // only in transfers mode
    transfers?: Transfer[];
    penaltyPoints?: number;
    currentPoints?: number;
}

export interface TransferSettings {
    currentTeam: { drivers: string[]; constructors: string[] };
    freeTransfers: number;
    maxTransfers?: number;
}

// POST /teams/upgrades: one swap that adds points and fits the budget
export interface Upgrade {
    kind: ItemKind;
    out: string;
    in: string;
    gain: number;
    priceChange: number;
}

// An earlier version of the team, kept while the page is open
export interface TeamVersion {
    team: SavedTeam;
    label: string;
}

// The two plans shown in the transfers popup for a given number of free transfers
export interface TransferPlans {
    free: number;
    best: OptimizeResult | null; // best plan, extra transfers allowed at −10 each
    freeOnly: OptimizeResult | null; // best plan using only the free transfers
}

// Name and ratings for any driver, also those without a prediction
export interface DriverInfo {
    name: string;
    ratings?: Ratings;
}

export interface TeammateStats {
    constructorId: string;
    drivers: [string, string];
    races: number;
    quali: [number, number];
    race: [number, number];
    points: [number, number];
    avgQuali: [number | null, number | null];
    avgFinish: [number | null, number | null];
    dnfs: [number, number];
}

// Everything the UI needs for one selectable driver or constructor
export interface CardItem {
    id: string;
    kind: ItemKind;
    name: string;
    code: string;
    number?: string | number;
    team: string;
    price: number;
    ownership: number;
    avatarColor: string;
    floor: number;
    expectedPoints: number;
    ceiling: number;
    ppm: number;
    qualiPos?: number;
    racePos?: number;
    dnfChance?: number;
    ratings?: Ratings;
    season?: SeasonStats;
    trackAvg?: number | null;
    recentFinishes?: RecentFinish[];
}

export const RISK_LABELS: Record<Risk, string> = {
    floor: 'Floor',
    expected: 'Middle',
    ceiling: 'Ceiling',
};

export const TRACK_LABELS: Record<TrackType, string> = {
    street: 'Street',
    high_speed: 'High speed',
    technical: 'Technical',
};

export const RATING_LABELS: Record<keyof Ratings, string> = {
    quali: 'Quali',
    race: 'Race',
    form: 'Form',
    reliability: 'Reliability',
    overtaking: 'Overtaking',
    trackFit: 'Track fit',
};

// Short explanations shown as tooltips wherever a rating appears
export const RATING_HELP: Record<keyof Ratings, string> = {
    quali: 'Average qualifying position this season',
    race: 'Average finishing position this season',
    form: 'Average finish in the last 5 races (recent results, not the whole season)',
    reliability: 'How rarely the car retires (few DNFs = high)',
    overtaking: 'Average places gained from the grid to the finish',
    trackFit: "How much better than usual they finish on this race's track type (50 = no difference)",
};
export const RATING_SCALE = 'Ratings go from 0 to 100 compared with the rest of the grid, 100 = best.';

export const RISK_HELP: Record<Risk, string> = {
    floor: 'Floor (P10): a bad weekend, 9 out of 10 results are better. The safe choice.',
    expected: 'Middle (P50): the most likely result.',
    ceiling: 'Ceiling (P90): a great weekend, only 1 in 10 results is better. The risky choice.',
};

export const pointsFor = (item: CardItem, risk: Risk): number =>
    risk === 'floor' ? item.floor : risk === 'ceiling' ? item.ceiling : item.expectedPoints;

// Shared selection: click selects, Ctrl/Cmd/Shift-click sets the comparison target
export interface PlayerLink {
  selectedId: string | null;
  compareId: string | null;
  hoverId: string | null;
  replacing: ItemKind | null; // kind of player being replaced, null when not in replace mode
  fade: (id: string) => boolean;
  onPick: (id: string, e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => void;
  onHover: (id: string | null) => void;
}

export const linkClass = (link: PlayerLink, id: string) =>
  `${link.selectedId === id ? 'link-sel' : ''} ${link.compareId === id ? 'link-cmp' : ''} ${link.hoverId === id ? 'link-hover' : ''}`;

// GET /status: whether the backend has predictions yet and where they came from
export interface BackendStatus {
    predictions: 'loading' | 'ready' | 'cached' | 'failed';
    rounds: string[];
    source: 'mlflow' | 'disk' | null;
    updatedAt: string | null;
    error: string | null;
}
