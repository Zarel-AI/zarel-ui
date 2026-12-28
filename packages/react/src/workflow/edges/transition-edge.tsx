// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Custom React Flow graph edge renderer for state-machine transitions.
 *
 * Self-loops (`from === to`) render as visible self-edges. Emphasis class
 * drives stroke + opacity; click activation handled via the optional
 * `onActivate` callback wired on the (focusable) transition label.
 *
 * INTERNAL — never re-exported from `@zarel-ai/react`.
 */
import * as React from 'react';
import {
    BaseEdge,
    EdgeLabelRenderer,
    getBezierPath,
    getSmoothStepPath,
    type Edge,
    type EdgeProps,
} from '@xyflow/react';
import type { EmphasisClass } from '../types.js';

// `[key: string]: unknown` index signature satisfies @xyflow/react v12's
// `Record<string, unknown>` constraint on transition data types.
export interface TransitionEdgeData {
    readonly emphasis: EmphasisClass;
    readonly label?: string;
    readonly from: string;
    readonly to: string;
    readonly onActivate?: (edge: { from: string; to: string }) => void;
    readonly [key: string]: unknown;
}

export type TransitionEdgeType = Edge<TransitionEdgeData, 'transitionEdge'>;

function strokeFor(emphasis: EmphasisClass): { width: number; opacity: number } {
    if (emphasis === 'emphasized') return { width: 2, opacity: 1 };
    if (emphasis === 'de-emphasized') return { width: 1, opacity: 0.55 };
    return { width: 1, opacity: 1 };
}

export function TransitionEdge(props: EdgeProps<TransitionEdgeType>): React.ReactElement {
    const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, source, target, data } = props;
    const isSelfLoop = source === target;

    // Self-loops: draw a small bezier arc up-and-back to make the transition visible.
    let edgePath: string;
    let labelX: number;
    let labelY: number;
    if (isSelfLoop) {
        const r = 60;
        const startX = sourceX;
        const startY = sourceY;
        edgePath = `M ${startX} ${startY} C ${startX + r} ${startY - r}, ${startX - r} ${startY - r}, ${startX} ${startY}`;
        labelX = startX;
        labelY = startY - r;
    } else {
        // Use bezier for varied source/target positions; smooth step otherwise.
        const useBezier = sourcePosition !== targetPosition;
        const [path, lx, ly] = useBezier
            ? getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition })
            : getSmoothStepPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });
        edgePath = path;
        labelX = lx;
        labelY = ly;
    }

    const stroke = strokeFor(data?.emphasis ?? 'normal');
    const interactive = typeof data?.onActivate === 'function';
    const handleActivate = React.useCallback(() => {
        if (data?.onActivate && data.from !== undefined && data.to !== undefined) {
            data.onActivate({ from: data.from, to: data.to });
        }
    }, [data]);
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

    return (
        <>
            <BaseEdge
                id={id}
                path={edgePath}
                style={{
                    stroke: data?.emphasis === 'emphasized' ? 'var(--cr-accent-default, #2563eb)' : 'var(--cr-fg-muted, #71717a)',
                    strokeWidth: stroke.width,
                    opacity: stroke.opacity,
                }}
                data-testid={`workflow-transition-edge-${id}`}
            />
            {(data?.label || interactive) && (
                <EdgeLabelRenderer>
                    <div
                        style={{
                            position: 'absolute',
                            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                            background: 'var(--cr-bg-elevated, #fff)',
                            padding: '2px 6px',
                            borderRadius: 4,
                            fontSize: 11,
                            pointerEvents: interactive ? 'all' : 'none',
                            cursor: interactive ? 'pointer' : 'default',
                        }}
                        data-testid={`workflow-transition-edge-label-${id}`}
                        role={interactive ? 'button' : undefined}
                        tabIndex={interactive ? 0 : undefined}
                        onClick={interactive ? handleActivate : undefined}
                        onKeyDown={interactive ? handleKeyDown : undefined}
                    >
                        {data?.label ?? `${data?.from} → ${data?.to}`}
                    </div>
                </EdgeLabelRenderer>
            )}
        </>
    );
}
