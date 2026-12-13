// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Barrel export for fetcher schemas + parse-result helpers.
 */
export {
    localizedContentSchema,
    type LocalizedContentSchemaOutput,
} from './localized-content-schema';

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
} from './parse-result';

export { roleSchema, roleListSchema, roleDetailSchema, type Role } from './role-schema';
export { flowSchema, flowListSchema, flowDetailSchema, type Flow, type FlowStep } from './flow-schema';
export {
    stateMachineSchema,
    type StateMachine,
    type StateMachineState,
    type StateMachineTransition,
} from './state-machine-schema';
