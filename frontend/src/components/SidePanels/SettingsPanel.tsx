// src/components/SidePanels/SettingsPanel.tsx
import React, { useState } from 'react';
import {
    DEFAULT_PARAMS,
    RISK_HELP,
    RISK_LABELS,
    TRACK_LABELS,
    type Horizon,
    type Params,
    type Risk,
    type TrackType,
} from '../../types/f1';
import './SidePanels.css';

interface SettingsPanelProps {
    params: Params;
    trackType: TrackType;
    horizon: Horizon;
    lockedCount: number;
    onChange: (params: Params) => void;
    onHorizonChange: (horizon: Horizon) => void;
    onOptimize: () => Promise<string>;
}

const RISKS: Risk[] = ['floor', 'expected', 'ceiling'];

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
    params,
    trackType,
    horizon,
    lockedCount,
    onChange,
    onHorizonChange,
    onOptimize,
}) => {
    const [message, setMessage] = useState('');
    // The explanation line under the settings: the hovered setting, otherwise the chosen risk
    const [hint, setHint] = useState<string | null>(null);
    const [optimizing, setOptimizing] = useState(false);

    const handleOptimize = async () => {
        setOptimizing(true);
        setMessage(await onOptimize());
        setOptimizing(false);
    };

    const sliders: { key: 'form' | 'track' | 'dnf'; label: string; hint: string }[] = [
        { key: 'form', label: 'Recent form', hint: 'Recent form: give more weight to results from the last 5 races' },
        {
            key: 'track',
            label: 'Track fit',
            hint: horizon === 1
                ? `Track fit: boost drivers who do better than usual on ${TRACK_LABELS[trackType].toLowerCase()} tracks`
                : "Track fit: boost drivers who do better than usual on each race's track type",
        },
        { key: 'dnf', label: 'DNF penalty', hint: 'DNF penalty: lower the points of players who often do not finish' },
    ];

    const horizonHint = 'Races: plan for the next race only, or for the total of the next 3 races';
    const optimizeHint =
        lockedCount > 0
            ? `Optimize: the best team within your budget, keeping your ${lockedCount} locked player${lockedCount === 1 ? '' : 's'}`
            : 'Optimize: the best team within your budget, including the best DRS Boost pick';
    const show = (text: string) => ({ onMouseEnter: () => setHint(text), onMouseLeave: () => setHint(null) });

    return (
        <div className="settings">
            <div className="settings-head">
                <h3 className="side-title">Settings</h3>
                {message && (
                    <span className="optimize-msg" title={message}>
                        {message}
                    </span>
                )}
                <button
                    type="button"
                    className="settings-reset"
                    onClick={() => {
                        onChange(DEFAULT_PARAMS);
                        onHorizonChange(1);
                    }}
                >
                    Reset
                </button>
            </div>

            <div className="setting-pair">
                <div className="toggle horizon" {...show(horizonHint)}>
                    {([1, 3] as Horizon[]).map((h) => (
                        <button key={h} type="button" className={horizon === h ? 'active' : ''} onClick={() => onHorizonChange(h)}>
                            {h === 1 ? '1 race' : '3 races'}
                        </button>
                    ))}
                </div>
                <div className="toggle">
                    {RISKS.map((r) => (
                        <button
                            key={r}
                            type="button"
                            className={`risk-${r} ${params.risk === r ? 'active' : ''}`}
                            onClick={() => onChange({ ...params, risk: r })}
                            {...show(RISK_HELP[r])}
                        >
                            {RISK_LABELS[r]}
                        </button>
                    ))}
                </div>
            </div>

            {sliders.map((s) => (
                <label key={s.key} className="setting-slider" {...show(s.hint)}>
                    <span className="setting-label">
                        {s.label} <i className="info-dot">?</i>
                    </span>
                    <input
                        type="range"
                        min={0}
                        max={100}
                        step={10}
                        value={params[s.key]}
                        onChange={(e) => onChange({ ...params, [s.key]: Number(e.target.value) })}
                    />
                    <strong className="setting-value">{params[s.key]}%</strong>
                </label>
            ))}

            <p className="setting-hint" title={hint ?? RISK_HELP[params.risk]}>
                {hint ?? RISK_HELP[params.risk]}
            </p>

            <button type="button" className="optimize-btn" onClick={handleOptimize} disabled={optimizing} {...show(optimizeHint)}>
                {optimizing ? 'Working…' : lockedCount > 0 ? `Optimize (${lockedCount} locked)` : 'Optimize team'}
            </button>
        </div>
    );
};
