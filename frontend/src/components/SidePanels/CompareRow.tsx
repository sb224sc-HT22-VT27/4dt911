// src/components/SidePanels/CompareRow.tsx
import React from 'react';
import { cssVar } from '../../theme/palettes';


interface CompareRowProps {
    label: string;
    a: number;
    b: number;
    format: (v: number) => string;
    hint?: string; // what the stat means, shown on hover
}

// Bar share for A: 50% when equal, leaning towards the larger value
const shareA = (a: number, b: number) => {
    if (a === b) return 50;
    const gap = Math.min(Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1), 1);
    return a > b ? 50 + 45 * gap : 50 - 45 * gap;
};

export const CompareRow: React.FC<CompareRowProps> = ({ label, a, b, format, hint }) => {
    const share = shareA(a, b);
    return (
        <div className="compare-row">
            <div className="compare-row-head">
                <span className={share > 50 ? 'winner' : ''}>
                    <i className="ab-tag">A</i>
                    {format(Number(a.toFixed(2)))}
                </span>
                <span className={`compare-label ${hint ? 'has-hint' : ''}`} title={hint}>
                    {label}
                </span>
                <span className={share < 50 ? 'winner' : ''}>
                    {format(Number(b.toFixed(2)))}
                    <i className="ab-tag">B</i>
                </span>
            </div>
            <div className="compare-track">
                <span style={{ width: `${share}%`, backgroundColor: cssVar('compare-a') }} />
                <span style={{ width: `${100 - share}%`, backgroundColor: cssVar('compare-b') }} />
            </div>
        </div>
    );
};
