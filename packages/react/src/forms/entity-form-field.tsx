// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Compound API field component. Spec 013 FR-B05–B09 + spec-040 FR-009a.
//
// - Resolves `field` by name via the M1 `<EntityProvider>` context.
// - If name in `hiddenFields` → renders null (no DOM, no RHF registration).
// - If name in `readOnlyFields` OR field has `compute` → disabled.
// - Wires the field to RHF state via Controller.
// - On unknown field name → inline error placeholder (mirrors M1
//   <EntityField>'s behaviour).
// - Spec-040: translates encoded ValidationIssue messages via useI18n() at
//   the display site so a single compiled schema works under any locale.

import type { FocusEvent } from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import { Controller } from 'react-hook-form';
import { cn } from '../lib/cn.js';
import { FieldInput } from '../primitives/field-input.js';
import { useEntityContext } from '../context/entity-context.js';
import { useI18n } from '../i18n/use-i18n.js';
import { translateIssue } from '../i18n/translate-issue.js';
import { usePrimitives } from '../provider/index.js';
import { useEntityFormContext } from './entity-form-context.js';
import { chosenTransitionRequiresReason, governedInputField, governedValueOf, stateOf } from './governed-field-choices.js';

export interface EntityFormFieldProps {
    name: string;
    className?: string;
}

/**
 * Whether a blur only moves focus to another control of the SAME composite input — the
 * `role="group"` an `address`, `geolocation`, `period` or `enum[]` input renders around its boxes.
 *
 * Scoped to that group, not to the whole field wrapper: a `reference` input's Clear button sits
 * inside the wrapper too, takes focus, and unmounts, so a wrapper-wide rule never touched the field
 * and its Required error stopped appearing. The group must be inside this field, so a group the
 * whole form sits in counts for nothing. A `relatedTarget` of `null` (a press on a part's label)
 * still touches the field.
 */
function movesWithinOneGroup(event: FocusEvent<HTMLElement>): boolean {
    const group = (event.target as Element).closest('[role="group"]');
    return group !== null
        && event.currentTarget.contains(group)
        && group.contains(event.relatedTarget as Node | null);
}

export function EntityFormField({ name, className }: EntityFormFieldProps): React.JSX.Element | null {
    const ctx = useEntityFormContext();
    const entityCtx = useEntityContext();
    const { t } = useI18n();

    if (ctx.hiddenFields.has(name)) {
        return null;
    }

    if (entityCtx.error) {
        return (
            <p role="alert" className={cn('text-xs text-destructive', className)}>
                {thrownTextOf(entityCtx.error)}
            </p>
        );
    }

    const field = entityCtx.fields.get(name);
    if (!field) {
        return (
            <p role="alert" className={cn('text-xs text-destructive', className)}>
                {t('forms.fieldNotFound', { name, entity: entityCtx.entity })}
            </p>
        );
    }

    const forcedReadOnly = ctx.readOnlyFields.has(name) || field.compute != null;
    // A governed field an update offers is a choice among the transitions the actor may take from the
    // record's current value, "no change" first.
    const choices = ctx.governedChoices.get(name);
    const inputField = choices === undefined
        ? field
        : governedInputField(field, choices, (state) => t('forms.transitionNoChange', { state }));

    return (
        <Controller
            name={name}
            control={ctx.form.control}
            render={({ field: rhfField, fieldState }) => (
                // onBlurCapture bridges the native focus/blur event into
                // RHF's `field.onBlur` so RHF can flip the field to "touched"
                // (required for `mode: 'onTouched'` validation timing).
                //
                //
                // Except when focus moves between the boxes of ONE composite input: touching the
                // field there validated a half-typed value, so "Enter the city" appeared the moment
                // a person tabbed from Street into the City box they were about to fill.
                <div
                    onBlurCapture={(event) => {
                        if (!movesWithinOneGroup(event)) rhfField.onBlur();
                    }}
                >
                    <FieldInput
                        field={inputField}
                        // React Hook Form types a field's value as `any`; `FieldInput` declares it
                        // `unknown` and every renderer narrows before reading it.
                        value={choices === undefined ? rhfField.value as unknown : stateOf(rhfField.value)}
                        onChange={(next) => rhfField.onChange(choices === undefined ? next : governedValueOf(choices, String(next)))}
                        error={translateIssue(fieldState.error?.message, t)}
                        disabled={forcedReadOnly}
                        className={className}
                        displayLabel={(ctx.refLabels != null && Object.prototype.hasOwnProperty.call(ctx.refLabels, name) ? ctx.refLabels[name] : undefined)}
                    />
                    {choices !== undefined && chosenTransitionRequiresReason(choices, rhfField.value) ? (
                        <TransitionReason name={name} />
                    ) : null}
                </div>
            )}
        />
    );
}

/** The reason a chosen transition demands (`requires_reason`), sent with the update as `reason`. */
function TransitionReason({ name }: { name: string }): React.JSX.Element {
    const ctx = useEntityFormContext();
    const { Label, Textarea } = usePrimitives();
    const { t } = useI18n();
    const id = `transition-reason-${name}`;
    return (
        <div className="mt-2 flex flex-col gap-1">
            <Label htmlFor={id}>{t('forms.transitionReason')}</Label>
            <Textarea
                id={id}
                required
                value={ctx.transitionReason}
                onChange={(event) => ctx.setTransitionReason(event.target.value)}
                data-testid={id}
            />
        </div>
    );
}
