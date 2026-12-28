// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Public surface of the WorkflowGraph module.
 *
 * Internal-only modules (nodes/, transitions/, layout/, a11y/, graph-canvas) are
 * NOT re-exported. `@xyflow/react` and `dagre` likewise stay private — see
 * `contracts/component-public-surface.md`.
 */
export { WorkflowGraph } from './workflow-graph.js';
export type { WorkflowGraphProps } from './workflow-graph.js';

export { EntityRecordWorkflow } from './entity-record-workflow.js';
export type { EntityRecordWorkflowProps } from './entity-record-workflow.js';

export {
    WorkflowGraphProvider,
    useWorkflowGraph,
} from './workflow-graph-provider.js';
export type { WorkflowGraphProviderProps } from './workflow-graph-provider.js';

export { useStateMachineDefinition } from './use-state-machine-definition.js';
export type { StateMachineDefinitionResult } from './use-state-machine-definition.js';

export type {
    EmphasisClass,
    WorkflowStateNode,
    WorkflowTransitionEdge,
    WorkflowGraphData,
} from './types.js';
