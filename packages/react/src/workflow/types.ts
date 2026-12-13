// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Internal data shapes used by the workflow graph to bridge the catalog's
 * transition projection (`UserVisibleTransitionTool` from `@zarel-ai/sdk`)
 * and the rendering layer.
 *
 * No new wire-format extension. These are pure UI-side types.
 */

export type EmphasisClass = 'normal' | 'emphasized' | 'de-emphasized';

export interface WorkflowStateNode {
    /** State name as declared in the catalog. Used as React Flow node id and as the human-readable label. */
    readonly id: string;
    readonly label: string;
    readonly isActive: boolean;
    readonly emphasis: EmphasisClass;
}

export interface WorkflowTransitionEdge {
    /** Stable id: `${from}__${to}` plus disambiguator suffix for parallel transitions. */
    readonly id: string;
    readonly from: string;
    readonly to: string;
    readonly label?: string;
    readonly emphasis: EmphasisClass;
    readonly requiresReason: boolean;
}

export interface WorkflowGraphData {
    readonly nodes: ReadonlyArray<WorkflowStateNode>;
    readonly edges: ReadonlyArray<WorkflowTransitionEdge>;
    readonly currentState: string | null;
    readonly isLoading: boolean;
    readonly isError: boolean;
    readonly error: Error | null;
    /**
     * Soft record-fetch error — the static graph still renders; only the
     * highlight could not be applied. Distinct from `error`, which is fatal.
     */
    readonly recordError: Error | null;
    readonly entity: string;
    readonly field: string;
    readonly recordId: number | string | null;
}
