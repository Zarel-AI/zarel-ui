// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T005 — shared zod schema for LocalizedContent JSONB column.
 *
 * Outer `z.record` accepts arbitrary BCP-47 locale codes (per Spec A,
 * the JSONB column is open-keyed). Inner block is `.passthrough()` so
 * future server additions (e.g. a `tooltip` field) survive the parse —
 * FR-005. Trade-off: server typos like `lable` are NOT caught.
 */
import { z } from 'zod';

const localeBlockSchema = z
    .object({
        label: z.string().optional(),
        description: z.string().optional(),
    })
    .passthrough();

export const localizedContentSchema = z
    .record(z.string(), localeBlockSchema)
    .default({});

export type LocalizedContentSchemaOutput = z.output<typeof localizedContentSchema>;
