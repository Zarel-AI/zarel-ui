// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Hidden semantic text-alternative for the WorkflowGraph.
 *
 * Two `<table>` elements (states + transitions) marked with `sr-only` so
 * sighted users see the React-Flow surface; screen-reader users get the
 * tabular structure that NVDA/JAWS/VoiceOver navigate cleanly.
 *
 * INTERNAL — never re-exported from `@zarel-ai/react`.
 */
import * as React from 'react';
import { useI18n } from '../../i18n/use-i18n.js';
import type { WorkflowStateNode, WorkflowTransitionEdge } from '../types.js';

export interface GraphTextAlternativeProps {
    readonly nodes: ReadonlyArray<WorkflowStateNode>;
    readonly edges: ReadonlyArray<WorkflowTransitionEdge>;
    readonly currentState: string | null;
}

export function GraphTextAlternative({ nodes, edges, currentState }: GraphTextAlternativeProps): React.ReactElement {
    const { t } = useI18n();
    return (
        <div className="sr-only" role="region" aria-label={t('workflow.a11yLabel')}>
            {currentState !== null && (
                <p>
                    {t('workflow.currentlyAtPrefix')}
                    {currentState}
                </p>
            )}
            <table>
                <caption>{t('workflow.statesHeader')}</caption>
                <thead>
                    <tr>
                        <th scope="col">{t('workflow.stateHeader')}</th>
                    </tr>
                </thead>
                <tbody>
                    {nodes.map((node) => (
                        <tr key={node.id} aria-current={node.isActive ? 'true' : undefined}>
                            <th scope="row">
                                {node.label}
                                {node.isActive && <span> {t('workflow.activeBadge')}</span>}
                            </th>
                        </tr>
                    ))}
                </tbody>
            </table>
            <table>
                <caption>{t('workflow.transitionsHeader')}</caption>
                <thead>
                    <tr>
                        <th scope="col">{t('workflow.fromHeader')}</th>
                        <th scope="col">{t('workflow.toHeader')}</th>
                    </tr>
                </thead>
                <tbody>
                    {edges.map((edge) => (
                        <tr key={edge.id}>
                            <td>{edge.from}</td>
                            <td>{edge.to}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
