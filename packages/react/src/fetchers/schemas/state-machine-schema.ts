// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T012 — zod schema for the state-machine sub-shape inside an
 * entity-record response.
 *
 * Not a top-level fetcher response — state-machines arrive as a field on
 * an entity record. Schema is used by state-machine-form-provider.tsx
 * when it extracts the machine from the entity payload.
 *
 * `.passthrough()` per FR-005. A transition names no role: who takes a transition is a grant's.
 */
import { z } from 'zod';
import { localizedContentSchema } from './localized-content-schema.js';

const stateSchema = z
    .object({
        name: z.string().min(1),
        i18n: localizedContentSchema,
    })
    .passthrough();

const transitionSchema = z
    .object({
        id: z.string().min(1),
        from: z.string().min(1),
        to: z.string().min(1),
    })
    .passthrough();

const layoutSchema = z
    .record(
        z.string(),
        z.object({ x: z.number(), y: z.number() }).passthrough(),
    )
    .optional();

export const stateMachineSchema = z
    .object({
        states: z.array(stateSchema).default([]),
        transitions: z.array(transitionSchema).default([]),
        layout: layoutSchema,
    })
    .passthrough();

export type StateMachine = z.output<typeof stateMachineSchema>;
export type StateMachineState = z.output<typeof stateSchema>;
export type StateMachineTransition = z.output<typeof transitionSchema>;
