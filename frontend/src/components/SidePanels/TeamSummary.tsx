// src/components/SidePanels/TeamSummary.tsx
import React from 'react';
import { DistGraph } from '../Charts/DistGraph';
import { RISK_LABELS, type CardItem, type Risk, type TeamEvaluation, type Upgrade } from '../../types/f1';
import './SidePanels.css';

interface TeamSummaryProps {
    team: CardItem[];
    evaluation: TeamEvaluation | null;
    baseEvaluation: TeamEvaluation | null; // shown as +/− (the team before the swap or the last edit)
    swapping: boolean;
    risk: Risk;
    upgrades: Upgrade[];
    players: Map<string, CardItem>;
    onConfirm: () => void;
    onUpgrade: (upgrade: Upgrade) => void;
}

const Diff: React.FC<{ value: number }> = ({ value }) => {
    const d = Number(value.toFixed(1));
    return <span className={`stat-diff ${d > 0 ? 'up' : d < 0 ? 'down' : ''}`}>{d > 0 ? `+${d}` : d < 0 ? `−${Math.abs(d)}` : '±0'}</span>;
};

const RISKS: Risk[] = ['floor', 'expected', 'ceiling'];

export const TeamSummary: React.FC<TeamSummaryProps> = ({
    team,
    evaluation,
    baseEvaluation,
    swapping,
    risk,
    upgrades,
    players,
    onConfirm,
    onUpgrade,
}) => {
    const byId = new Map(team.map((i) => [i.id, i]));
    const drsDriver = evaluation?.drs ? byId.get(evaluation.drs) : undefined;
    // The best few upgrades, one per incoming player so the list shows different options
    const shownUpgrades = upgrades.filter((u, i) => upgrades.findIndex((x) => x.in === u.in) === i).slice(0, 2);

    return (
        <div className="side-panel">
            <h3 className="side-title">
                {swapping ? 'Team info · with the swap' : baseEvaluation ? 'Team info · vs last edit' : 'Team info'}
            </h3>


            <div className="stat-tiles">
                {RISKS.map((r) => (
                    <div key={r} className={`stat-tile risk-${r} ${risk === r ? 'active' : ''}`}>
                        <span className="stat-tile-label">{RISK_LABELS[r]}</span>
                        <strong>{evaluation ? evaluation[r] : '–'}</strong>
                        {evaluation && baseEvaluation && <Diff value={evaluation[r] - baseEvaluation[r]} />}
                    </div>
                ))}
            </div>

            {evaluation && (
                <DistGraph
                    p10={evaluation.floor}
                    p50={evaluation.expected}
                    p90={evaluation.ceiling}
                    risk={risk}
                    ghost={baseEvaluation ? { p10: baseEvaluation.floor, p50: baseEvaluation.expected, p90: baseEvaluation.ceiling } : undefined}
                />
            )}

            <div className={`drs-row ${drsDriver ? '' : 'empty'}`}>
                <span className="drs-badge">DRS 2x</span>
                <span>{drsDriver ? drsDriver.name : 'No DRS Boost picked, press DRS on a driver row'}</span>
            </div>
            {swapping ? (
                <button type="button" className="replace-btn confirm" onClick={onConfirm}>
                    Confirm swap
                </button>
            ) : (
                <div className="upgrades">
                    <span className="upgrades-title" title="Single swaps that add points and fit your remaining budget">
                        Affordable upgrades
                    </span>
                    {shownUpgrades.length === 0 ? (
                        <span className="upgrades-empty">No single swap adds points within your budget.</span>
                    ) : (
                        <ul>
                            {shownUpgrades.map((u) => (
                                <li key={`${u.out}-${u.in}`}>
                                    <button type="button" onClick={() => onUpgrade(u)} title="Try this swap">
                                        <span className="upgrade-names">
                                            {players.get(u.out)?.name ?? u.out} → <strong>{players.get(u.in)?.name ?? u.in}</strong>
                                        </span>
                                        <span className="stat-diff up">+{u.gain}</span>
                                        <span className="upgrade-price">
                                            {u.priceChange > 0 ? `+€${u.priceChange}M` : u.priceChange < 0 ? `−€${Math.abs(u.priceChange)}M` : '±€0M'}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
};
