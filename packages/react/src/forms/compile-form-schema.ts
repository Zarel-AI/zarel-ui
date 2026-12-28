// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Compiles a list of FieldToolDefinitions into a single ZodObject suitable
// for `zodResolver(schema)` inside an <EntityFormProvider>. Spec 013 FR-F01,
// FR-F05; data-model.md §"Validation pipeline".
//
// Reuses M1's per-field `compileFieldValidator`. `hiddenFields` and
// `readOnlyFields` deliberately do NOT influence the schema — they are
// rendering-time concerns; the schema stays deterministic across UI modes
// (FR-F03).
//
// Spec-040: validation messages are emitted as structured ValidationIssue
// shapes encoded into the Zod `message` string. Library form components and
// hosts decode via `translateIssue` from `../i18n/translate-issue`.

import { z } from 'zod';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { compileFieldValidator } from '../validation/compile-field-validator.js';
import type { FieldConstraintChecker } from '../validation/field-constraint-checker.js';

/**
 * `checkConstraints` is the injected constraint predicate (spec
 * 20260818-injected-constraint-checker). Omitting it does not mean "no rules": every rule the
 * fields declare is then reported deferred, and the form discloses that instead of presenting an
 * unchecked field as validated. `<EntityFormProvider>` supplies it from
 * `<FieldConstraintProvider>`; a host calling this util directly passes its own.
 */
export function compileFormSchema(
    fields: FieldToolDefinition[],
    checkConstraints?: FieldConstraintChecker,
): z.ZodObject<Record<string, z.ZodTypeAny>> {
    const shape: Record<string, z.ZodTypeAny> = {};
    for (const field of fields) {
        shape[field.name] = compileFieldValidator(field, { checkConstraints });
    }
    return z.object(shape);
}
