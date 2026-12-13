// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Public surface of the WorkflowGraph module.
 *
 * Internal-only modules (nodes/, transitions/, layout/, a11y/, graph-canvas) are
 * NOT re-exported. `@xyflow/react` and `dagre` likewise stay private — see
 * `contracts/component-public-surface.md`.
 */
export { WorkflowGraph } from './workflow-graph';
export type { WorkflowGraphProps } from './workflow-graph';

export { EntityRecordWorkflow } from './entity-record-workflow';
export type { EntityRecordWorkflowProps } from './entity-record-workflow';

export {
    WorkflowGraphProvider,
    useWorkflowGraph,
} from './workflow-graph-provider';
export type { WorkflowGraphProviderProps } from './workflow-graph-provider';

export { useStateMachineDefinition } from './use-state-machine-definition';
export type { StateMachineDefinitionResult } from './use-state-machine-definition';

export type {
    EmphasisClass,
    WorkflowStateNode,
    WorkflowTransitionEdge,
    WorkflowGraphData,
} from './types';
