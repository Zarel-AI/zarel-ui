// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Barrel export for fetcher schemas + parse-result helpers.
 */
export {
    localizedContentSchema,
    type LocalizedContentSchemaOutput,
} from './localized-content-schema.js';

export {
    parseWith,
    isParseError,
    ok,
    err,
    isOk,
    isErr,
    type Ok,
    type Err,
    type Result,
    type ParseError,
    type ResourceFamily,
} from './parse-result.js';

export { roleSchema, roleListSchema, roleDetailSchema, type Role } from './role-schema.js';
export { flowSchema, flowListSchema, flowDetailSchema, type Flow, type FlowStep } from './flow-schema.js';
export {
    stateMachineSchema,
    type StateMachine,
    type StateMachineState,
    type StateMachineTransition,
} from './state-machine-schema.js';
