// src/components/SidePanels/TeammatesView.tsx
import React from 'react';
import { CompareRow } from './CompareRow';
import { cssVar } from '../../theme/palettes';
import type { DriverInfo, TeammateStats } from '../../types/f1';

interface TeammatesViewProps {
    pair: TeammateStats; // the team is picked in the Compare header
    driverInfo: Map<string, DriverInfo>;
}

export const TeammatesView: React.FC<TeammatesViewProps> = ({ pair, driverInfo }) => {

    const [a, b] = pair.drivers.map((id) => driverInfo.get(id));
    const nameA = a?.name ?? 'Driver A';
    const nameB = b?.name ?? 'Driver B';

    const h2h = (label: string, [winsA, winsB]: [number, number]) => (
        <div className="h2h-row">
            <span className="h2h-label">{label}</span>
            <div className="h2h-score">
                <strong className={winsA >= winsB ? 'lead' : ''}>
                    <i className="ab-tag">A</i>
                    {winsA}
                </strong>
                <div className="h2h-bar">
                    <span style={{ flex: winsA || 0.001, backgroundColor: cssVar('compare-a') }} />
                    <span style={{ flex: winsB || 0.001, backgroundColor: cssVar('compare-b') }} />
                </div>
                <strong className={winsB >= winsA ? 'lead' : ''}>
                    {winsB}
                    <i className="ab-tag">B</i>
                </strong>
            </div>
        </div>
    );

    return (
        <div className="teammates-view">
            <div className="h2h-top">
                <div className="h2h-names">
                    <span>
                        <i className="name-dot" style={{ backgroundColor: cssVar('compare-a') }} />
                        <i className="ab-tag">A</i>
                        {nameA}
                    </span>
                    <span className="compare-vs">{pair.races} races together</span>
                    <span>
                        <i className="name-dot" style={{ backgroundColor: cssVar('compare-b') }} />
                        <i className="ab-tag">B</i>
                        {nameB}
                    </span>
                </div>
            </div>

            <div className="compare-grid">
                {h2h('Qualifying head-to-head', pair.quali)}
                {h2h('Race head-to-head', pair.race)}
                <CompareRow label="Points together" a={pair.points[0]} b={pair.points[1]} format={(v) => `${v}`} />
                {pair.avgQuali[0] !== null && pair.avgQuali[1] !== null && (
                    <CompareRow
                        label="Avg quali"
                        a={pair.avgQuali[0]}
                        b={pair.avgQuali[1]}
                        format={(v) => `P${v}`}
                    />
                )}
                {pair.avgFinish[0] !== null && pair.avgFinish[1] !== null && (
                    <CompareRow
                        label="Avg finish"
                        a={pair.avgFinish[0]}
                        b={pair.avgFinish[1]}
                        format={(v) => `P${v}`}
                    />
                )}
                <CompareRow label="DNFs" a={pair.dnfs[0]} b={pair.dnfs[1]} format={(v) => `${v}`} />
            </div>
        </div>
    );
};
