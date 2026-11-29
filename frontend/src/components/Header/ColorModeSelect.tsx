import React, { useState } from 'react';
import { applyColorMode, COLOR_MODES, loadColorMode, saveColorMode, type ColorMode } from '../../theme/palettes';

export const ColorModeSelect: React.FC = () => {
    const [mode, setMode] = useState<ColorMode>(loadColorMode);
    const current = COLOR_MODES.find((m) => m.id === mode);

    const change = (next: ColorMode) => {
        setMode(next);
        applyColorMode(next);
        saveColorMode(next);
    };

    return (
        <label className="color-mode" title={current?.description}>
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                <path
                    d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                />
                <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
            <span className="color-mode-text">Colours</span>
            <select value={mode} onChange={(e) => change(e.target.value as ColorMode)} aria-label="Colour-blind mode">
                {COLOR_MODES.map((m) => (
                    <option key={m.id} value={m.id} title={m.description}>
                        {m.label}
                    </option>
                ))}
            </select>
        </label>
    );
};
