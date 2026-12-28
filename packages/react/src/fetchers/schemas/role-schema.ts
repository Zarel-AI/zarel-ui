// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T008 — zod schema for the `roles` resource family.
 *
 * `.passthrough()` per FR-005 (extra fields pass through unmodified).
 * Optional `i18n` defaults to `{}` via `localizedContentSchema`.
 */
import { z } from 'zod';
import { localizedContentSchema } from './localized-content-schema.js';

export const roleSchema = z
    .object({
        name: z.string().min(1),
        i18n: localizedContentSchema,
        // Declared rather than left to `.passthrough()`: the form binds a control to it, and a
        // key that only survives because nothing looks at it is a key the parser cannot report on.
        auto_assign: z.boolean().optional(),
    })
    .passthrough();

export const roleListSchema = z.array(roleSchema).default([]);
export const roleDetailSchema = roleSchema;

export type Role = z.output<typeof roleSchema>;
