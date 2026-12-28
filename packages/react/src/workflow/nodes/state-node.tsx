// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Custom React Flow node renderer for state-machine states.
 *
 * Pure-controlled — no internal state. Visual treatment driven entirely by
 * `data` props (active, emphasis class) plus the optional `onActivate`
 * callback.
 *
 * INTERNAL — never re-exported from `@zarel-ai/react`.
 */
import * as React from 'react';
import { Handle, Position } from '@xyflow/react';
import type { Node, NodeProps } from '@xyflow/react';
import { useI18n } from '../../i18n/use-i18n.js';
import type { EmphasisClass } from '../types.js';

// `[key: string]: unknown` index signature satisfies @xyflow/react v12's
// `Record<string, unknown>` constraint on node data types.
export interface StateNodeData {
    readonly label: string;
    readonly isActive: boolean;
    readonly emphasis: EmphasisClass;
    readonly onActivate?: (stateName: string) => void;
    readonly [key: string]: unknown;
}

export type StateNodeType = Node<StateNodeData, 'stateNode'>;

const baseStyle: React.CSSProperties = {
    padding: '10px 14px',
    borderRadius: 8,
    background: 'var(--cr-bg-elevated, #fff)',
    color: 'var(--cr-fg-default, #111111)',
    fontSize: 13,
    minWidth: 120,
    textAlign: 'center',
    border: '1px solid var(--cr-border-default, #d4d4d8)',
};

function emphasisToOpacity(emphasis: EmphasisClass): number {
    return emphasis === 'de-emphasized' ? 0.55 : 1;
}

export function StateNode({ id, data }: NodeProps<StateNodeType>): React.ReactElement {
    const { t } = useI18n();
    const interactive = typeof data.onActivate === 'function';
    const handleActivate = React.useCallback(() => {
        if (data.onActivate) data.onActivate(id);
    }, [id, data]);
    const handleKeyDown = React.useCallback(
        (event: React.KeyboardEvent<HTMLDivElement>) => {
            if (!interactive) return;
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                handleActivate();
            }
        },
        [interactive, handleActivate],
    );

    const style: React.CSSProperties = {
        ...baseStyle,
        opacity: emphasisToOpacity(data.emphasis),
        borderWidth: data.isActive ? 3 : 1,
        borderColor: data.isActive ? 'var(--cr-accent-default, #2563eb)' : baseStyle.borderColor,
        background: data.isActive ? 'var(--cr-accent-bg-subtle, #eff6ff)' : baseStyle.background,
        cursor: interactive ? 'pointer' : 'default',
    };

    return (
        <div
            style={style}
            data-testid={`workflow-state-node-${id}`}
            data-active={data.isActive ? 'true' : undefined}
            data-emphasis={data.emphasis}
            aria-current={data.isActive ? 'true' : undefined}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            onClick={interactive ? handleActivate : undefined}
            onKeyDown={interactive ? handleKeyDown : undefined}
        >
            <Handle type="target" position={Position.Top} style={{ visibility: 'hidden' }} />
            <span>{data.label}</span>
            {data.isActive && (
                <span className="sr-only"> {t('workflow.activeBadge')}</span>
            )}
            <Handle type="source" position={Position.Bottom} style={{ visibility: 'hidden' }} />
        </div>
    );
}
