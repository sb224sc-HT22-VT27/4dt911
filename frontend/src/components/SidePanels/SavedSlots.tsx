// src/components/SidePanels/SavedSlots.tsx
import React, { useState } from 'react';
import { RISK_LABELS, type Risk, type SavedTeam, type TeamEvaluation, type TeamVersion } from '../../types/f1';
import './SidePanels.css';

interface SavedSlotsProps {
    slots: (SavedTeam | null)[];
    evaluations: (TeamEvaluation | null)[];
    activeSlot: number | null;
    risk: Risk;
    history: TeamVersion[]; // earlier versions of the team, newest first
    historyEvaluations: (TeamEvaluation | null)[];
    current: TeamEvaluation | null;
    onSave: (slot: number) => void;
    onLoad: (slot: number) => void;
    onDelete: (slot: number) => void;
    onRestore: (index: number) => void;
}

export const SavedSlots: React.FC<SavedSlotsProps> = ({
    slots,
    evaluations,
    activeSlot,
    risk,
    history,
    historyEvaluations,
    current,
    onSave,
    onLoad,
    onDelete,
    onRestore,
}) => {
    const [selected, setSelected] = useState(0);
    const [version, setVersion] = useState(0);
    const slot = slots[selected];
    const shownVersion = Math.min(version, Math.max(history.length - 1, 0));

    // "14:05 · 287 pts (−12) · before transfers": the points of an earlier version compared with the team now
    const versionText = (i: number) => {
        const v = history[i];
        const [time, ...reason] = v.label.split(' ');
        const e = historyEvaluations[i];
        const diff = e && current ? Number((e[risk] - current[risk]).toFixed(1)) : null;
        const vsNow = diff === null ? '' : diff > 0 ? ` (+${diff})` : diff < 0 ? ` (−${Math.abs(diff)})` : ' (same)';
        return [time, e ? `${e[risk]} pts${vsNow}` : null, reason.join(' ')].filter(Boolean).join(' · ');
    };

    return (
        <div className="saved-slots">
            <h3 className="side-title">Saved teams</h3>
            <div className="saved-row">
                <select
                    className={`saved-select ${activeSlot === selected ? 'active' : ''}`}
                    value={selected}
                    onChange={(e) => setSelected(Number(e.target.value))}
                    title={`Points for ${RISK_LABELS[risk].toLowerCase()}`}
                >
                    {slots.map((s, i) => (
                        <option key={i} value={i}>
                            Team {i + 1} · {!s ? 'Empty' : evaluations[i] ? `${evaluations[i]![risk]} pts` : 'Saved'}
                        </option>
                    ))}
                </select>
                <button type="button" className="saved-btn save" onClick={() => onSave(selected)} title="Save current team here">
                    Save
                </button>
                <button type="button" className="saved-btn" disabled={!slot} onClick={() => onLoad(selected)}>
                    Load
                </button>
                <button type="button" className="saved-btn delete" disabled={!slot} onClick={() => onDelete(selected)}>
                    Delete
                </button>
            </div>
            <div className="saved-row">
                <select
                    className="saved-select history"
                    value={shownVersion}
                    onChange={(e) => setVersion(Number(e.target.value))}
                    disabled={!history.length}
                    title="Your team before each optimize, transfer, swap, load or clear, with its points now and the difference to your current team (kept until you reload the page)"
                >
                    {history.length === 0 ? (
                        <option value={0}>History · no earlier versions yet</option>
                    ) : (
                        history.map((_, i) => (
                            <option key={i} value={i}>
                                {versionText(i)}
                            </option>
                        ))
                    )}
                </select>
                <button
                    type="button"
                    className="saved-btn"
                    disabled={!history.length}
                    onClick={() => onRestore(shownVersion)}
                    title="Go back to this version (your current team is kept in the history)"
                >
                    Restore
                </button>
            </div>
        </div>
    );
};
