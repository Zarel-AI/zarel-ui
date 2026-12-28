// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
// `enum[]` — the closed value LIST (spec `20260818-132747-closed-set-field-type`).
//
// It is to `enum` what `reference[]` is to `reference`, and it renders as a checkbox group
// rather than a multi-select because the vocabularies it serves are small (3-5 members) and
// every member is visible without opening anything. That also needs no primitive the adopter
// does not already supply: `Checkbox` and `Label` are in the port; a multi-select is not.
//
// WHY THIS EXISTS AT ALL, since the fields that motivated the type are not dashboard-editable
// today: a vocabulary member with no renderer falls through `selectInputRenderer`'s `default:`
// to the branch whose own comment reads "Defensive: unknown field_type" and edits as a plain
// text box. For a list that means a human types `["dev","prod"]` into a string field and the
// write boundary refuses it — which is precisely the defect this spec closes, reintroduced one
// layer up. `time`, `period` and `duration` are in that state right now (measured); adding a
// sixteenth type without a renderer would have made it four.
//
// ORDER IS PRESERVED, NEVER REBUILT. Checking a box APPENDS; unchecking removes in place. The
// obvious implementation — rebuild the value from the declared `options` order on every
// toggle — would silently SORT the field, and `['a','b']` and `['b','a']` are different values
// (spec boundary case, pinned by `enum-array.test.ts`). A form that quietly reorders a list is a
// form that edits a field the user did not touch.

import { usePrimitives } from '../../provider/index.js';
import { cn } from '../../lib/cn.js';
import { stringFromInput } from '../../validation/coercers.js';
import { EM_DASH } from '../../lib/format-value.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';
import { FieldGroup } from './field-group.js';
import { useCompositeValue } from './use-composite-value.js';

/** The stored value as a list of codes. A non-list reads as empty — the boundary refuses it. */
function itemsOf(value: unknown): string[] {
    return Array.isArray(value) ? value.map((v) => stringFromInput(v)) : [];
}

export function EnumArrayDisplay({ field, value, className }: PerTypeDisplayProps): JSX.Element {
    const { Badge } = usePrimitives();
    const items = itemsOf(value);
    if (items.length === 0) {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    return (
        <span className={cn('inline-flex flex-wrap gap-1', className)}>
            {items.map((code, index) => (
                // The index is part of the key because a list may legally repeat a member
                // (`unique_items` is what forbids it, and it is opt-in).
                <Badge key={`${code}-${index}`} variant="secondary">
                    {(field.values != null && Object.prototype.hasOwnProperty.call(field.values, code) ? field.values[code] : undefined) ?? code}
                </Badge>
            ))}
        </span>
    );
}

export function EnumArrayInput(props: PerTypeInputProps): JSX.Element {
    const { Checkbox, Label } = usePrimitives();
    const { id, field, value, onChange, disabled } = props;
    const options = field.options ?? [];
    const selected = itemsOf(value);
    const composite = useCompositeValue(value, onChange);

    return (
        <FieldGroup input={props} className="flex flex-col gap-2">
            {options.map((opt) => {
                const checked = selected.includes(opt);
                const optionId = `${id}-${opt}`;
                return (
                    <div key={opt} className="flex items-center gap-2">
                        <Checkbox
                            id={optionId}
                            checked={checked}
                            disabled={disabled}
                            onCheckedChange={(next) => {
                                const held = itemsOf(composite.latest());
                                // A second tick of the same box in one batch reads it still unchecked
                                // from a primitive that answers `!checked`; appending again would store
                                // the member twice, so it emits nothing.
                                if (next === true && held.includes(opt)) return;
                                composite.emit(next === true
                                    ? [...held, opt]
                                    : held.filter((v) => v !== opt));
                            }}
                        />
                        <Label htmlFor={optionId}>{(field.values != null && Object.prototype.hasOwnProperty.call(field.values, opt) ? field.values[opt] : undefined) ?? opt}</Label>
                    </div>
                );
            })}
        </FieldGroup>
    );
}
