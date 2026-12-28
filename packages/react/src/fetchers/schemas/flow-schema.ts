// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T009 — zod schema for the `flows` resource family.
 *
 * What `GET /contract/flows` and `GET /contract/flows/{name}` send (`ContractFlow`): the flow
 * declaration's members — its `trigger`, its steps, its `on_completion` — the labels a contract
 * publish resolved for it (`i18n`), and the row's bookkeeping, which `.passthrough()` keeps (FR-005).
 * `<FlowForm>` saves what it loaded back through `PUT /contract/flows/{name}`, so a member it edits
 * is read here, never assumed.
 */
import { z } from 'zod';
import type { FlowStepEdit, FlowTriggerInputEdit } from '../../forms/types.js';
import { localizedContentSchema } from './localized-content-schema.js';

/**
 * A trigger input is a field declaration in the field vocabulary: its `type` is one of the
 * vocabulary's names, keyed by the published body's own union like the step actions below, so a type the
 * body gains fails this build, and one it lacks is refused at load rather than at the save.
 */
type TriggerInputType = FlowTriggerInputEdit['type'];
export const TRIGGER_INPUT_TYPES: Record<TriggerInputType, true> = {
    string: true, number: true, boolean: true, period: true, currency: true, date: true, time: true, address: true,
    datetime: true, 'reference[]': true, markdown: true, enum: true, 'enum[]': true, reference: true, duration: true,
    geolocation: true,
};

const flowTriggerInputSchema = z
    .object({
        name: z.string().min(1),
        type: z.enum(Object.keys(TRIGGER_INPUT_TYPES) as [TriggerInputType, ...TriggerInputType[]]),
        description: z.string().optional(),
        required: z.boolean().optional(),
    })
    .passthrough();

/**
 * The two start modes, as the write body declares them. A stored trigger outside them is refused
 * here, as a load failure the form shows, rather than loaded into a form whose save would be refused.
 */
const flowTriggerSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('conversational'),
        intent: z.string(),
        confidence_threshold: z.number().optional(),
        inputs: z.array(flowTriggerInputSchema).optional(),
    }).passthrough(),
    z.object({ type: z.literal('headless') }).passthrough(),
]);

type StepErrorAction = NonNullable<FlowStepEdit['on_error']>['action'];

/**
 * What a step may do when it fails, keyed by the published body's own union: a `Record` over it
 * refuses a member the body does not have AND requires every member it has, so an action the body
 * gains fails this build rather than every flow that uses it at load time.
 */
const STEP_ERROR_ACTIONS: Record<StepErrorAction, true> = { abort_flow: true, fallback: true, respond_to_user: true };
export const FLOW_STEP_ERROR_ACTIONS = Object.keys(STEP_ERROR_ACTIONS) as [StepErrorAction, ...StepErrorAction[]];

// A step is identified by its `name`. Every step holds an `input`: one with no data holds `{}`.
const flowStepSchema = z
    .object({
        name: z.string(),
        // A step runs ONE thing: a capability or an action, never both.
        capability: z.string().optional(),
        action: z.string().optional(),
        depends_on: z.array(z.string()).optional(),
        condition: z.string().optional(),
        input: z.record(z.string(), z.unknown()),
        output_key: z.string().optional(),
        on_error: z.object({
            action: z.enum(FLOW_STEP_ERROR_ACTIONS),
            fallback: z.unknown().optional(),
        }).passthrough().optional(),
    })
    .passthrough()
    .refine((step) => (step.capability === undefined) !== (step.action === undefined), {
        message: 'a step names exactly one of `capability` and `action`',
    });

const flowCompletionSchema = z
    .object({
        name: z.string().min(1),
        condition: z.string().optional(),
    })
    .passthrough();

export const flowSchema = z
    .object({
        name: z.string().min(1),
        i18n: localizedContentSchema,
        trigger: flowTriggerSchema,
        steps: z.array(flowStepSchema).default([]),
        on_completion: z.array(flowCompletionSchema).optional(),
    })
    .passthrough();

export const flowListSchema = z.array(flowSchema).default([]);
export const flowDetailSchema = flowSchema;

export type Flow = z.output<typeof flowSchema>;
export type FlowStep = z.output<typeof flowStepSchema>;
