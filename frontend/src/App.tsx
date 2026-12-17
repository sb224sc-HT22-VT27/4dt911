// src/App.tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { TeamPanel } from './components/TeamPanel/TeamPanel';
import { BudgetPill } from './components/TeamPanel/BudgetPill';
import { DriverInfoPanel } from './components/F1Card/DriverInfoPanel';
import { AnalyticsPanel } from './components/AnalyticsPanel/AnalyticsPanel';
import { TeamSummary } from './components/SidePanels/TeamSummary';
import { TransfersModal } from './components/TeamPanel/TransfersModal';
import { SavedSlots } from './components/SidePanels/SavedSlots';
import { GuideTour } from './components/Guide/GuideTour';
import { RulesModal } from './components/Info/RulesModal';
import { PredictorModal } from './components/Info/PredictorModal';
import { ComparisonPanel } from './components/SidePanels/ComparisonPanel';
import { SettingsPanel } from './components/SidePanels/SettingsPanel';
import { ColorModeSelect } from './components/Header/ColorModeSelect';
import { RaceSelect } from './components/Header/RaceSelect';
import { PickerModal } from './components/TeamPanel/PickerModal';
import {
  evaluateTeam,
  fetchConstructors,
  fetchDrivers,
  fetchPredictions,
  fetchStatus,
  fetchPredictionsByRound,
  fetchStats,
  fetchTeammates,
  fetchUpcomingRaces,
  fetchUpgrades,
  GRID_AVERAGE_ID,
  optimizeTeam,
  toCards,
} from './api/fantasyApi';
import {
  DEFAULT_PARAMS,
  RISK_LABELS,
  type BackendStatus,
  type CardItem,
  type Constructor,
  type Driver,
  type DriverInfo,
  type Horizon,
  type ItemKind,
  type OptimizeResult,
  type PlayerLink,
  type Params,
  type PlayerStats,
  type Prediction,
  type Race,
  type RoundPoints,
  type SavedTeam,
  type TransferPlans,
  type TeammateStats,
  type TeamEvaluation,
  type TeamVersion,
  type Upgrade,
} from './types/f1';

const ids = (list: (string | null)[]) => list.filter(Boolean) as string[];
const EMPTY_DRIVERS: (string | null)[] = [null, null, null, null, null];
const EMPTY_CONSTRUCTORS: (string | null)[] = [null, null];

// The guide opens by itself the first time someone visits
const GUIDE_KEY = 'optigrid-guide-seen';
const guideSeen = () => {
  try {
    return localStorage.getItem(GUIDE_KEY) === 'yes';
  } catch {
    return true;
  }
};

// Saved teams live in the browser for now
const SLOTS_KEY = 'f1-saved-teams';
const idList = (v: unknown, n: number) =>
  Array.isArray(v) && v.length === n && v.every((x) => x === null || typeof x === 'string');
const isSavedTeam = (v: unknown): v is SavedTeam => {
  const t = v as SavedTeam;
  return !!t && idList(t.drivers, 5) && idList(t.constructors, 2) && (t.drs === null || typeof t.drs === 'string');
};
const loadSlots = (): (SavedTeam | null)[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(SLOTS_KEY) ?? 'null');
    if (Array.isArray(saved) && saved.length === 3) return saved.map((s) => (isSavedTeam(s) ? s : null));
  } catch {
    // storage unavailable or corrupt, start empty
  }
  return [null, null, null];
};

function App() {
  const [races, setRaces] = useState<Race[]>([]);
  const [round, setRound] = useState('');
  const [rosterDrivers, setRosterDrivers] = useState<Driver[]>([]);
  const [rosterConstructors, setRosterConstructors] = useState<Constructor[]>([]);
  const [predictions, setPredictions] = useState<Prediction[] | null>(null);
  const [driverStats, setDriverStats] = useState<PlayerStats[]>([]);
  const [constructorStats, setConstructorStats] = useState<PlayerStats[]>([]);
  const [teammates, setTeammates] = useState<TeammateStats[]>([]);
  const [evaluation, setEvaluation] = useState<TeamEvaluation | null>(null);
  const [plannerData, setPlannerData] = useState<RoundPoints[]>([]);
  const [plannerCount, setPlannerCount] = useState(5);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<BackendStatus | null>(null);

  const [driverIds, setDriverIds] = useState<(string | null)[]>(EMPTY_DRIVERS);
  const [constructorIds, setConstructorIds] = useState<(string | null)[]>(EMPTY_CONSTRUCTORS);
  const [drsId, setDrsId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [compareId, setCompareId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [replace, setReplace] = useState<{ kind: ItemKind; slot: number; outId: string; candidateId: string | null } | null>(null);
  const [replaceListOpen, setReplaceListOpen] = useState(false);
  const [candidateEval, setCandidateEval] = useState<{ key: string; evaluation: TeamEvaluation } | null>(null);
  const [budget, setBudget] = useState(100);
  const [params, setParams] = useState<Params>(DEFAULT_PARAMS);
  const [horizon, setHorizon] = useState<Horizon>(1);
  const [slots, setSlots] = useState<(SavedTeam | null)[]>(loadSlots);
  const [slotEvaluations, setSlotEvaluations] = useState<(TeamEvaluation | null)[]>([null, null, null]);
  const [lockedIds, setLockedIds] = useState<string[]>([]);
  const [upgrades, setUpgrades] = useState<Upgrade[]>([]);
  // The team's points before the last edit, to show +/− after every change
  const [teamChange, setTeamChange] = useState<TeamEvaluation | null>(null);
  const lastEval = useRef<{ teamKey: string; settingsKey: string; evaluation: TeamEvaluation } | null>(null);
  const [savePrompt, setSavePrompt] = useState(false);
  const [history, setHistory] = useState<TeamVersion[]>([]);
  const [historyEvaluations, setHistoryEvaluations] = useState<(TeamEvaluation | null)[]>([]);
  const [freeTransfers, setFreeTransfers] = useState(2);
  const [transfersOpen, setTransfersOpen] = useState(false);
  const [transferPlans, setTransferPlans] = useState<TransferPlans | null>(null);
  const hasAutoPicked = useRef(false);
  const [guideOpen, setGuideOpen] = useState(() => !guideSeen());
  const [infoOpen, setInfoOpen] = useState<'rules' | 'predictor' | null>(null);

  const closeGuide = () => {
    setGuideOpen(false);
    try {
      localStorage.setItem(GUIDE_KEY, 'yes');
    } catch {
      // storage unavailable, the guide just shows again next visit
    }
  };

  // The selected race plus the next ones when planning 3 races ahead
  const rounds = useMemo(() => {
    const start = races.findIndex((r) => r.round === round);
    return start < 0 ? [] : races.slice(start, start + horizon).map((r) => r.round);
  }, [races, round, horizon]);
  const fail = (err: unknown) => setError(err instanceof Error ? err.message : 'Unknown error');

  // Ask the backend whether predictions are ready; keep asking while it is still loading or refreshing
  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    const poll = () =>
      fetchStatus()
        .then((s) => {
          if (!active) return;
          setStatus(s);
          const done = s.predictions === 'ready' || s.predictions === 'failed' || (s.predictions === 'cached' && s.error);
          if (!done) timer = window.setTimeout(poll, 3000);
        })
        .catch(() => {
          if (active) timer = window.setTimeout(poll, 5000);
        });
    poll();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);
  // Changes whenever the backend swaps in new predictions, so everything below refetches
  const dataVersion =
    status && (status.predictions === 'ready' || status.predictions === 'cached') ? status.updatedAt ?? 'ready' : null;

  useEffect(() => {
    Promise.all([fetchDrivers(), fetchConstructors(), fetchUpcomingRaces(), fetchTeammates()])
      .then(([d, c, r, t]) => {
        setRosterDrivers(d);
        setRosterConstructors(c);
        setRaces(r);
        setTeammates(t);
        setRound(r[0].round);
      })
      .catch(fail);
  }, []);

  useEffect(() => {
    if (!round) return;
    Promise.all([fetchStats('driver', round), fetchStats('constructor', round)])
      .then(([d, c]) => {
        setDriverStats(d);
        setConstructorStats(c);
      })
      .catch(fail);
  }, [round]);

  useEffect(() => {
    if (!rounds.length || !dataVersion) return;
    let active = true;
    fetchPredictions(rounds, params)
      .then((p) => active && setPredictions(p))
      .catch(fail);
    return () => {
      active = false;
    };
  }, [rounds, params, dataVersion]);

  // The race planner looks 1-10 races ahead from the selected race
  const plannerStart = races.findIndex((r) => r.round === round);
  const plannerMax = plannerStart < 0 ? 0 : races.length - plannerStart;
  const plannerRaces = useMemo(
    () => (plannerStart < 0 ? [] : races.slice(plannerStart, plannerStart + plannerCount)),
    [races, plannerStart, plannerCount]
  );

  useEffect(() => {
    if (!plannerRaces.length || !dataVersion) return;
    let active = true;
    fetchPredictionsByRound(
      plannerRaces.map((r) => r.round),
      params
    )
      .then((d) => active && setPlannerData(d))
      .catch(fail);
    return () => {
      active = false;
    };
  }, [plannerRaces, params, dataVersion]);

  const allDrivers = useMemo(
    () => toCards(rosterDrivers, 'driver', predictions ?? [], driverStats),
    [rosterDrivers, predictions, driverStats]
  );
  const allConstructors = useMemo(
    () => toCards(rosterConstructors, 'constructor', predictions ?? [], constructorStats),
    [rosterConstructors, predictions, constructorStats]
  );

  const driverInfo = useMemo(() => {
    const ratings = new Map(driverStats.map((s) => [s.id, s.ratings]));
    return new Map<string, DriverInfo>(rosterDrivers.map((d) => [d.id, { name: d.name, ratings: ratings.get(d.id) }]));
  }, [rosterDrivers, driverStats]);

  const drivers = driverIds.map((id) => allDrivers.find((d) => d.id === id) ?? null);
  const constructors = constructorIds.map((id) => allConstructors.find((c) => c.id === id) ?? null);
  const team = [...drivers, ...constructors].filter(Boolean) as CardItem[];
  // The selected player (any player, not only team members), or the first driver by default
  const everyone = useMemo(() => [...allDrivers, ...allConstructors], [allDrivers, allConstructors]);
  const selected = everyone.find((i) => i.id === selectedId) ?? drivers.find(Boolean) ?? team[0];
  // The comparison target only counts when it is the same kind as the selected player
  const compared = everyone.find((i) => i.id === compareId);
  // Without a valid pick, B is the first other player of the same kind (your team first), like the Compare panel
  const defaultCompare = selected
    ? [...team, ...(selected.kind === 'driver' ? allDrivers : allConstructors)].find(
        (i) => i.kind === selected.kind && i.id !== selected.id
      )
    : undefined;
  const activeCompareId =
    compareId === GRID_AVERAGE_ID || (compared && selected && compared.kind === selected.kind && compared.id !== selected.id)
      ? compareId
      : (defaultCompare?.id ?? null);
  const remainingBudget = Number((budget - team.reduce((sum, i) => sum + i.price, 0)).toFixed(1));
  // Locks only count for players still in the team
  const activeLocks = lockedIds.filter((id) => team.some((i) => i.id === id));
  const lockKey = activeLocks.join(',');

  // Replace mode ends by itself when the player going out is no longer in that slot
  const slotIds = replace?.kind === 'driver' ? driverIds : constructorIds;
  const replacing = replace && slotIds[replace.slot] === replace.outId ? replace : null;
  const outItem = replacing ? everyone.find((i) => i.id === replacing.outId) : undefined;
  const isEligible = (i: CardItem) =>
    !!replacing &&
    !!outItem &&
    i.kind === replacing.kind &&
    !team.some((t) => t.id === i.id) &&
    i.price <= Number((remainingBudget + outItem.price).toFixed(1));
  const candidate = replacing ? everyone.find((i) => i.id === replacing.candidateId && isEligible(i)) : undefined;
  const hoverCandidate = replacing ? everyone.find((i) => i.id === hoverId && isEligible(i)) : undefined;
  const endReplace = () => {
    setReplace(null);
    setReplaceListOpen(false);
  };

  const link: PlayerLink = {
    selectedId: outItem?.id ?? selected?.id ?? null,
    compareId: replacing ? candidate?.id ?? activeCompareId : activeCompareId,
    hoverId,
    replacing: replacing?.kind ?? null,
    fade: (id) => {
      const item = everyone.find((i) => i.id === id);
      return !!replacing && !!item && id !== replacing.outId && !isEligible(item);
    },
    onPick: (id, e) => {
      if (replacing) {
        if (e.ctrlKey || e.metaKey || e.shiftKey) setCompareId(id);
        else if (everyone.some((i) => i.id === id && isEligible(i))) setReplace({ ...replacing, candidateId: id });
        return;
      }
      if ((e.ctrlKey || e.metaKey || e.shiftKey) && id !== selected?.id) setCompareId(id);
      else setSelectedId(id);
    },
    onHover: setHoverId,
  };
  const race = races.find((r) => r.round === round);
  const players = new Map(everyone.map((p) => [p.id, p]));

  // The team with the candidate swapped in, DRS stays on the slot when a driver replaces the DRS driver
  const swapIn = (list: (string | null)[]) => list.map((id) => (id === replacing?.outId ? candidate!.id : id));
  const newDriverIds = candidate && replacing?.kind === 'driver' ? swapIn(driverIds) : driverIds;
  const newConstructorIds = candidate && replacing?.kind === 'constructor' ? swapIn(constructorIds) : constructorIds;
  const newDrsId = candidate && drsId === replacing?.outId ? (replacing.kind === 'driver' ? candidate.id : null) : drsId;
  const newTeam = candidate ? [...newDriverIds, ...newConstructorIds].map((id) => everyone.find((i) => i.id === id)).filter(Boolean) as CardItem[] : team;
  const candidateKey = candidate ? JSON.stringify([newDriverIds, newConstructorIds, newDrsId, rounds, params]) : '';
  const newEvaluation = candidate && candidateEval?.key === candidateKey ? candidateEval.evaluation : null;
  // +/− for the chosen risk: the swap being tried, otherwise the last edit
  const [changeTo, changeFrom] = candidate ? [newEvaluation, evaluation] : [evaluation, teamChange];
  const pointsChange = changeTo && changeFrom ? Number((changeTo[params.risk] - changeFrom[params.risk]).toFixed(1)) : null;

  useEffect(() => {
    if (!candidateKey) return;
    let active = true;
    const [d, c, drs, r, p] = JSON.parse(candidateKey);
    evaluateTeam(ids(d), ids(c), drs, r, p)
      .then((e) => active && setCandidateEval({ key: candidateKey, evaluation: e }))
      .catch(fail);
    return () => {
      active = false;
    };
  }, [candidateKey]);

  const confirmSwap = () => {
    if (!replacing || !candidate) return;
    remember('before swap');
    dropLocks((id) => id !== replacing.outId);
    setSlot(replacing.kind, replacing.slot, candidate.id);
    setDrsId(newDrsId);
    setSelectedId(candidate.id);
    endReplace();
  };

  useEffect(() => {
    if (!replace) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setReplace(null);
      setReplaceListOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [replace]);

  useEffect(() => {
    if (!rounds.length || !dataVersion) return;
    let active = true;
    const teamKey = JSON.stringify([driverIds, constructorIds, drsId]);
    const settingsKey = JSON.stringify([rounds, params, dataVersion]);
    evaluateTeam(ids(driverIds), ids(constructorIds), drsId, rounds, params)
      .then((e) => {
        if (!active) return;
        // Keep the old points when only the team changed (not the settings) and the old team wasn't empty
        const prev = lastEval.current;
        const changed = prev && prev.settingsKey === settingsKey && prev.teamKey !== teamKey && prev.evaluation.cost > 0;
        setTeamChange(changed ? prev.evaluation : null);
        lastEval.current = { teamKey, settingsKey, evaluation: e };
        setEvaluation(e);
      })
      .catch(fail);
    return () => {
      active = false;
    };
  }, [driverIds, constructorIds, drsId, rounds, params, dataVersion]);

  // Single swaps that add points and fit the budget (from the backend)
  useEffect(() => {
    if (!rounds.length || !dataVersion) return;
    let active = true;
    fetchUpgrades(ids(driverIds), ids(constructorIds), drsId, budget, rounds, params)
      .then((u) => active && setUpgrades(u))
      .catch(() => active && setUpgrades([]));
    return () => {
      active = false;
    };
  }, [driverIds, constructorIds, drsId, budget, rounds, params, dataVersion]);

  // Points for the earlier versions of the team with the current settings
  useEffect(() => {
    if (!rounds.length || !dataVersion) return;
    let active = true;
    Promise.all(
      history.map((v) =>
        evaluateTeam(ids(v.team.drivers), ids(v.team.constructors), v.team.drs, rounds, params).catch(() => null)
      )
    ).then((e) => active && setHistoryEvaluations(e));
    return () => {
      active = false;
    };
  }, [history, rounds, params, dataVersion]);

  // Points for the saved teams with the current settings
  useEffect(() => {
    if (!rounds.length || !dataVersion) return;
    let active = true;
    Promise.all(
      slots.map((s) =>
        s ? evaluateTeam(ids(s.drivers), ids(s.constructors), s.drs, rounds, params).catch(() => null) : null
      )
    ).then((e) => active && setSlotEvaluations(e));
    return () => {
      active = false;
    };
  }, [slots, rounds, params, dataVersion]);

  const currentTeamKey = JSON.stringify([driverIds, constructorIds, drsId]);
  const activeSlot = slots.findIndex((s) => s && JSON.stringify([s.drivers, s.constructors, s.drs]) === currentTeamKey);

  const saveSlot = (slot: number) => {
    setSavePrompt(false);
    const next = slots.map((s, i) => (i === slot ? { drivers: driverIds, constructors: constructorIds, drs: drsId } : s));
    setSlots(next);
    try {
      localStorage.setItem(SLOTS_KEY, JSON.stringify(next));
    } catch {
      // storage unavailable, the slot still works until reload
    }
  };

  // Keep the current team as an earlier version before a bigger change (optimize, transfers, swap, load, clear)
  const remember = (reason: string) => {
    if (!team.length) return;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const version = { team: { drivers: driverIds, constructors: constructorIds, drs: drsId }, label: `${time} ${reason}` };
    setHistory((prev) =>
      prev[0] && JSON.stringify(prev[0].team) === JSON.stringify(version.team) ? prev : [version, ...prev].slice(0, 20)
    );
  };

  // Locks belong to the players in the team, so a player who leaves loses the lock
  const dropLocks = (keep: (id: string) => boolean) => setLockedIds((prev) => prev.filter(keep));

  const loadTeam = (saved: SavedTeam) => {
    // Players that are no longer selectable leave an empty slot
    const known = new Set([...allDrivers, ...allConstructors].map((i) => i.id));
    const keep = (id: string | null) => (id && known.has(id) ? id : null);
    dropLocks((id) => [...saved.drivers, ...saved.constructors].includes(id));
    setDriverIds(saved.drivers.map(keep));
    setConstructorIds(saved.constructors.map(keep));
    setDrsId(keep(saved.drs));
  };

  const loadSlot = (slot: number) => {
    const saved = slots[slot];
    if (!saved) return;
    remember(`before loading Team ${slot + 1}`);
    loadTeam(saved);
  };

  const restoreVersion = (index: number) => {
    const version = history[index];
    if (!version) return;
    remember('before restore');
    loadTeam(version.team);
  };

  const deleteSlot = (slot: number) => {
    const next = slots.map((s, i) => (i === slot ? null : s));
    setSlots(next);
    try {
      localStorage.setItem(SLOTS_KEY, JSON.stringify(next));
    } catch {
      // storage unavailable, the slot is still cleared until reload
    }
  };

  const clearTeam = () => {
    remember('before clear');
    setLockedIds([]);
    setDriverIds(EMPTY_DRIVERS);
    setConstructorIds(EMPTY_CONSTRUCTORS);
    setDrsId(null);
  };

  const optimize = async (): Promise<string> => {
    try {
      const result = await optimizeTeam(budget, rounds, params, activeLocks);
      remember('before optimize');
      setDriverIds(result.drivers);
      setConstructorIds(result.constructors);
      setDrsId(result.drs);
      return `Optimized for ${RISK_LABELS[params.risk].toLowerCase()}: ${result.points} pts`;
    } catch {
      return activeLocks.length ? `No team fits under €${budget}M with the locked players` : `No team fits under €${budget}M`;
    }
  };

  // Start with an optimized team the first time predictions arrive
  useEffect(() => {
    if (!hasAutoPicked.current && predictions && rosterDrivers.length) {
      hasAutoPicked.current = true;
      optimize();
    }
  });

  // Swap the suggested players into the same slots, new players fill empty slots
  const applyTransfers = (result: OptimizeResult) => {
    const swap = (slots: (string | null)[], kind: ItemKind) => {
      const moves = (result.transfers ?? []).filter((t) => t.kind === kind);
      const fills = moves.filter((t) => !t.out).map((t) => t.in);
      return slots.map((id) => (id === null ? fills.shift() ?? null : moves.find((t) => t.out === id)?.in ?? id));
    };
    setDriverIds(swap(driverIds, 'driver'));
    setConstructorIds(swap(constructorIds, 'constructor'));
    setDrsId(result.drs);
    dropLocks((id) => !(result.transfers ?? []).some((t) => t.out === id));
    setTransfersOpen(false);
    remember('before transfers');
    setSavePrompt(true);
  };

  // While the transfers popup is open: the best plan with extra transfers (−10 each)
  // and the best plan using only the free transfers, so the popup can compare them
  useEffect(() => {
    if (!transfersOpen || !rounds.length) return;
    let active = true;
    const settings = {
      currentTeam: { drivers: ids(driverIds), constructors: ids(constructorIds) },
      freeTransfers,
    };
    const locked = lockKey ? lockKey.split(',') : [];
    Promise.all([
      optimizeTeam(budget, rounds, params, locked, settings).catch(() => null),
      optimizeTeam(budget, rounds, params, locked, { ...settings, maxTransfers: freeTransfers }).catch(() => null),
    ]).then(([best, freeOnly]) => active && setTransferPlans({ free: freeTransfers, best, freeOnly }));
    return () => {
      active = false;
    };
  }, [transfersOpen, freeTransfers, driverIds, constructorIds, rounds, params, budget, lockKey]);

  const toggleLock = (id: string) =>
    setLockedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  // Try a suggested upgrade: opens replace mode with the new player already picked
  const tryUpgrade = (u: Upgrade) => {
    const slot = (u.kind === 'driver' ? driverIds : constructorIds).indexOf(u.out);
    if (slot < 0) return;
    setReplace({ kind: u.kind, slot, outId: u.out, candidateId: u.in });
    setSelectedId(u.out);
  };

  const setSlot = (kind: CardItem['kind'], slot: number, id: string | null) => {
    const setter = kind === 'driver' ? setDriverIds : setConstructorIds;
    setter((prev) => prev.map((current, i) => (i === slot ? id : current)));
  };

  const removeFromTeam = (id: string) => {
    dropLocks((x) => x !== id);
    setDriverIds((prev) => prev.map((d) => (d === id ? null : d)));
    setConstructorIds((prev) => prev.map((c) => (c === id ? null : c)));
    setDrsId((prev) => (prev === id ? null : prev));
  };

  // Returns why an item can't be added, or null if it can
  const addBlocker = (item: CardItem): string | null => {
    const ids = item.kind === 'driver' ? driverIds : constructorIds;
    if (ids.includes(item.id)) return 'In team';
    if (!ids.includes(null)) return item.kind === 'driver' ? 'Driver slots full' : 'Constructor slots full';
    if (item.price > remainingBudget) return 'Over budget';
    return null;
  };

  const addToTeam = (item: CardItem) => {
    if (addBlocker(item)) return;
    const ids = item.kind === 'driver' ? driverIds : constructorIds;
    setSlot(item.kind, ids.indexOf(null), item.id);
  };

  if (error || !race || !predictions) {
    return (
      <div className="app-status">
        {error ? (
          <>
            <p className="status-error">{error}</p>
            <p className="status-hint">
              Start the backend on port 8000.
            </p>
            <button type="button" className="status-retry" onClick={() => window.location.reload()}>
              Retry
            </button>
          </>
        ) : status?.predictions === 'failed' ? (
          <>
            <p className="status-error">Predictions are unavailable</p>
            <p className="status-hint">{status.error ?? 'The backend could not load the ML models.'}</p>
            <button type="button" className="status-retry" onClick={() => window.location.reload()}>
              Retry
            </button>
          </>
        ) : (
          <p className="status-loading">
            {status?.predictions === 'loading'
              ? 'The backend is loading the predictions, this can take a minute…'
              : 'Loading F1 Fantasy data…'}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" />
          <h1>OptiGrid</h1>
        </div>
        <RaceSelect races={races} selectedRound={round} rounds={rounds} onSelect={(r) => { endReplace(); setRound(r); }} />
        <div className="header-actions">
          {status?.predictions === 'cached' && (
            <span
              className="data-chip"
              title={
                status.error
                  ? `Could not refresh from MLflow (${status.error}). Showing the last saved predictions.`
                  : 'Showing saved predictions while fresh ones load.'
              }
            >
              {status.error ? 'Saved predictions' : 'Refreshing…'}
            </span>
          )}
          <button type="button" className="header-link" onClick={() => setInfoOpen('rules')}>
            F1 Fantasy rules
          </button>
          <button type="button" className="header-link" onClick={() => setInfoOpen('predictor')}>
            How predictions work
          </button>
          <ColorModeSelect />
          <button type="button" className="guide-btn" onClick={() => setGuideOpen(true)}>
            <span>?</span> Guide
          </button>
        </div>
      </header>

      <div className="dashboard-grid">
        <div className="grid-col col-left">
          <section className="panel panel-saved">
            <SavedSlots
              slots={slots}
              evaluations={slotEvaluations}
              activeSlot={activeSlot >= 0 ? activeSlot : null}
              risk={params.risk}
              history={history}
              historyEvaluations={historyEvaluations}
              current={evaluation}
              onSave={saveSlot}
              onLoad={loadSlot}
              onDelete={deleteSlot}
              onRestore={restoreVersion}
            />
          </section>
          <section className="panel panel-team">
            <TeamPanel
              budgetRow={
                <>
                  <div className="team-budget-row">
                    <BudgetPill totalBudget={budget} remainingBudget={remainingBudget} onBudgetChange={setBudget} />
                    <button type="button" className="clear-team-btn" onClick={clearTeam}>
                      Clear team
                    </button>
                  </div>
                  {savePrompt && (
                    <div className="save-prompt">
                      <span>Transfers applied. Save as</span>
                      {slots.map((s, i) => (
                        <button key={i} type="button" onClick={() => saveSlot(i)} title={s ? 'Replaces the team saved here' : 'Empty slot'}>
                          Team {i + 1}
                        </button>
                      ))}
                      <button type="button" className="dismiss" onClick={() => setSavePrompt(false)} aria-label="Not now">
                        ✕
                      </button>
                    </div>
                  )}
                </>
              }
              headerExtra={
                <div className="team-head-actions">
                  {pointsChange !== null && (
                    <span
                      className={`points-change ${pointsChange > 0 ? 'up' : pointsChange < 0 ? 'down' : ''}`}
                      title={candidate ? 'Points change with the swap you are trying' : 'Points change since your last edit'}
                    >
                      {pointsChange > 0 ? '+' : pointsChange < 0 ? '−' : '±'}
                      {Math.abs(pointsChange)} pts
                    </span>
                  )}
                  <button
                    type="button"
                    className="transfers-btn"
                    onClick={() => setTransfersOpen(true)}
                    disabled={!team.length}
                    title="Suggest the best transfers for this team"
                  >
                    ⇄ Transfers
                  </button>
                </div>
              }
              drivers={drivers}
              constructors={constructors}
              allDrivers={allDrivers}
              allConstructors={allConstructors}
              remainingBudget={remainingBudget}
              params={params}
              drsId={drsId}
              lockedIds={new Set(activeLocks)}
              link={link}
              replacingOutId={replacing?.outId ?? null}
              candidate={candidate ?? null}
              onReplace={(kind, slot, outId) => {
                setReplace({ kind, slot, outId, candidateId: null });
                setSelectedId(outId);
              }}
              onToggleDrs={(id) => setDrsId((prev) => (prev === id ? null : id))}
              onToggleLock={toggleLock}
              onSelect={(kind, slot, item) => setSlot(kind, slot, item.id)}
              onRemove={removeFromTeam}
            />
          </section>
          <section className="panel panel-settings">
            <SettingsPanel
              params={params}
              trackType={race.trackType}
              horizon={horizon}
              lockedCount={activeLocks.length}
              onChange={(p) => { endReplace(); setParams(p); }}
              onHorizonChange={(h) => { endReplace(); setHorizon(h); }}
              onOptimize={optimize}
            />
          </section>
        </div>

        <div className="grid-col col-main">
          {replacing && outItem && (
            <div className="replace-bar">
              <span className="replace-text">
                {candidate ? (
                  <>
                    Swapping <strong>{outItem.name}</strong> (€{outItem.price}M) → <strong>{candidate.name}</strong> (€{candidate.price}M)
                  </>
                ) : (
                  <>
                    Replacing <strong>{outItem.name}</strong> (€{outItem.price}M) — pick a {replacing.kind} from the chart, the planner or the list
                  </>
                )}
              </span>
              {upgrades.some((u) => u.out === replacing.outId) && (
                <span className="replace-upgrades" title="Players that add points and fit your budget">
                  Upgrades:
                  {upgrades
                    .filter((u) => u.out === replacing.outId)
                    .map((u) => (
                      <button
                        key={u.in}
                        type="button"
                        className={`upgrade-chip ${candidate?.id === u.in ? 'active' : ''}`}
                        onClick={() => setReplace({ ...replacing, candidateId: u.in })}
                      >
                        {players.get(u.in)?.code ?? u.in} <b>+{u.gain}</b>
                      </button>
                    ))}
                </span>
              )}
              <button type="button" className="replace-btn" onClick={() => setReplaceListOpen(true)}>
                Pick from list
              </button>
              {candidate && (
                <button type="button" className="replace-btn confirm" onClick={confirmSwap}>
                  Confirm swap
                </button>
              )}
              <button type="button" className="replace-btn" onClick={endReplace}>
                Cancel
              </button>
            </div>
          )}
          <section className="panel panel-helper">
            <AnalyticsPanel
              team={team}
              link={link}
              allDrivers={allDrivers}
              allConstructors={allConstructors}
              plannerRaces={plannerRaces}
              plannerCount={plannerCount}
              plannerMax={plannerMax}
              onPlannerCountChange={setPlannerCount}
              plannerData={plannerData}
              risk={params.risk}
              addBlocker={addBlocker}
              onAdd={addToTeam}
            />
          </section>
          <section className="panel panel-comparison">
            <ComparisonPanel
              drivers={allDrivers}
              constructors={allConstructors}
              teamDrivers={drivers}
              teamConstructors={constructors}
              teammates={teammates}
              selectedId={link.selectedId}
              compareId={replacing ? hoverCandidate?.id ?? link.compareId : link.compareId}
              onSelect={setSelectedId}
              onCompare={setCompareId}
              driverStats={driverStats}
              constructorStats={constructorStats}
              driverInfo={driverInfo}
              race={race}
            />
          </section>
        </div>

        <div className="grid-col col-right">
          <section className="panel panel-info">
            <DriverInfoPanel
              item={selected}
              gridRatings={
                (selected?.kind === 'constructor' ? constructorStats : driverStats).find((s) => s.id === GRID_AVERAGE_ID)
                  ?.ratings
              }
              inTeam={!!selected && team.some((i) => i.id === selected.id)}
              blocker={selected ? addBlocker(selected) : null}
              hideAction={!!replacing}
              onAdd={addToTeam}
              onRemove={removeFromTeam}
            />
          </section>
          <section className="panel panel-summary">
            <TeamSummary
              team={newTeam}
              evaluation={newEvaluation ?? evaluation}
              baseEvaluation={candidate ? (newEvaluation ? evaluation : null) : teamChange}
              swapping={!!candidate}
              risk={params.risk}
              upgrades={upgrades}
              players={players}
              onConfirm={confirmSwap}
              onUpgrade={tryUpgrade}
            />
          </section>
        </div>
      </div>

      {replacing && replaceListOpen && (
        <PickerModal
          type={replacing.kind}
          items={replacing.kind === 'driver' ? allDrivers : allConstructors}
          selectedIds={new Set(team.map((i) => i.id))}
          remainingBudget={Number((remainingBudget + (outItem?.price ?? 0)).toFixed(1))}
          risk={params.risk}
          onSelect={(item) => {
            setReplace({ ...replacing, candidateId: item.id });
            setReplaceListOpen(false);
          }}
          onClose={() => setReplaceListOpen(false)}
        />
      )}

      {guideOpen && <GuideTour onClose={closeGuide} />}
      {infoOpen === 'rules' && <RulesModal onClose={() => setInfoOpen(null)} />}
      {infoOpen === 'predictor' && <PredictorModal onClose={() => setInfoOpen(null)} />}

      {transfersOpen && (
        <TransfersModal
          freeTransfers={freeTransfers}
          plans={transferPlans}
          players={players}
          risk={params.risk}
          lockedNames={activeLocks.map((id) => players.get(id)?.name ?? id)}
          onFreeTransfersChange={setFreeTransfers}
          onApply={applyTransfers}
          onClose={() => setTransfersOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
