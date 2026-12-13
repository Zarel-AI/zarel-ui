// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Shared in-memory editor types for the contract resource
 * components (Roles, Policies, State Machines, Flows).
 *
 * These shapes are part of `@zarel-ai/react`'s public surface. They
 * are the inputs/outputs of every `submitFn` extension point.
 *
 * Co-located here (not under each editor folder) because:
 * - Several editors share types (e.g. `ResourceRef` used by PolicyMatrix
 *   AND consumed by RoleReference paths).
 * - Re-exporting from one place keeps the package barrel clean.
 */
// Library-local mirror of `LocalizedContent` from
// `@zarel-ai/contract-model/core`. Duplicated here (instead of imported)
// to satisfy `@zarel-ai/react`'s public-isolation fitness test
// (`runtime/packages/public-fitness/tests/react--public-isolation.test.ts`) — the library may not
// import any `@zarel-ai/*` package at runtime. The shape mirrors
// `@zarel-ai/contract-model`'s `LocalizedContent`; if that
// definition drifts, the consumer-side adapter at the dashboard layer is
// responsible for round-tripping through the public surface.
import type { ContractFlowInput } from '@zarel-ai/sdk';

export interface LocaleBlock {
    readonly label?: string;
    readonly description?: string;
    readonly values?: Readonly<Record<string, string>>;
    readonly states?: Readonly<Record<string, string>>;
    readonly transitions?: Readonly<Record<string, { readonly label?: string; readonly description?: string }>>;
}

export interface LayoutBlock {
    readonly nodes?: Readonly<Record<string, { readonly x: number; readonly y: number }>>;
}

export type LocalizedContent = Readonly<Record<string, LocaleBlock>> & {
    readonly layout?: LayoutBlock;
};

// US1 — Roles ------------------------------------------------------------

export interface RoleEdit {
    readonly name: string;
    i18n: LocalizedContent;
    /**
     * The one column `PATCH /contract/roles/{name}` actually writes, and the reason this field
     * exists: `i18n` is hydrated on READ from `contract."semantics/labels"` and written only by a
     * contract publish, so a form offering nothing else had nothing to submit — it sent
     * `{name, i18n}`, the route dropped both and answered 200, and the save reported success over
     * a write that did not happen. `is_active` is the route's other writable column and is
     * deliberately absent: DELETE is how this surface retires a role.
     */
    auto_assign?: boolean;
    readonly referencedBy?: ReadonlyArray<RoleReference>;
}

export interface RoleReference {
    readonly kind: 'policy' | 'transition' | 'flow_step';
    readonly identifier: string;
    readonly path: string;
}

// (Sub-spec C removed the unused PolicyMatrix family; its ResourceRef /
// PolicyCell / PolicyCellKey / PolicyMatrixState / PolicyMatrixFilter types
// went with it.)

// US3 — State Machines ---------------------------------------------------

export interface StateEdit {
    readonly name: string;
    i18n: LocalizedContent;
}

export interface TransitionEdit {
    readonly id: string;
    from: string;
    to: string;
    requires_reason?: boolean;
    hitl?: boolean;
    i18n?: LocalizedContent;
}

export interface StateMachineLayout {
    nodes: Record<string, { readonly x: number; readonly y: number }>;
}

export interface StateMachineEdit {
    readonly entity_name: string;
    readonly field_name: string;
    states: ReadonlyArray<StateEdit>;
    transitions: ReadonlyArray<TransitionEdit>;
    layout?: StateMachineLayout;
}

// US4 — Flows ------------------------------------------------------------

/**
 * What `<FlowForm>` edits: the flow DECLARATION, the body `POST /contract/flows` and
 * `PUT /contract/flows/{name}` parse with the authoring `FlowDefinitionSchema`. It is the
 * SDK's published body, generated from the contract plane's OpenAPI document, so it is named here,
 * never restated: a `trigger`, steps that each state their `input`, and `on_completion`. A flow's
 * labels are not in it: a contract publish writes them, and the form shows them read-only.
 */
export type FlowEdit = ContractFlowInput;

/** One step of a flow declaration. */
export type FlowStepEdit = FlowEdit['steps'][number];

/** What starts a flow: `conversational` with an `intent`, or `headless` with nothing else. */
export type FlowTriggerEdit = FlowEdit['trigger'];

/** One input a conversational trigger declares: a field declaration in the field vocabulary. */
export type FlowTriggerInputEdit = NonNullable<Extract<FlowTriggerEdit, { type: 'conversational' }>['inputs']>[number];

/** One of a flow's `on_completion` entries. */
export type OnCompletionHandler = NonNullable<FlowEdit['on_completion']>[number];

/**
 * One run of a flow, as `GET /runtime/flows/instances` actually sends it.
 *
 * This declared `started_at: string` (required) and `steps: ReadonlyArray<FlowRunStep>`
 * (required) — a shape the route has never sent. `runtime."flows/instances"` carries
 * `created_at` / `updated_at`, and per-step history lives in the SIBLING
 * `evidence."flows/events"` table. So `<FlowRunHistory>` crashed on `run.steps.map(...)`
 * for every flow with at least one run, and rendered an empty `<time>`.
 *
 * `FlowRunStep` stood beside this and is gone with the field that carried it: nothing
 * produces one. A per-step trace is a separate read of the event log (the dashboard's
 * flow-detail page does exactly that); it is not a property of the run row.
 */
export interface FlowRun {
    readonly id: string;
    readonly flow_name: string;
    // The five statuses the DB CHECK on `flows/instances.status` admits — this
    // omitted `paused` and `resuming`, both of which the engine really persists.
    readonly status: 'running' | 'paused' | 'resuming' | 'completed' | 'failed';
    readonly created_at: string;
    readonly updated_at: string;
}

