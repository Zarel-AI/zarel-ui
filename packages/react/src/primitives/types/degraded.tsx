// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import { usePrimitives } from '../../provider/index.js';
import { cn } from '../../lib/cn.js';
import { stringFromInput } from '../../validation/coercers.js';
import { EM_DASH } from '../../lib/format-value.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';

// The fallback for a field type this copy of the library HAS NO CASE FOR — spec FR-A06, FR-A07.
//
// It is no longer a bag of types waiting for a renderer. Every member of the field-type vocabulary
// now has a first-class renderer on both sides, and `lint-field-type-has-a-renderer` holds that at
// a ceiling of zero; the last five arrived later, and each of the earlier departures is
// recorded at the case that replaced it in `../field-display` and `../field-input`. What reaches
// here is a type the SERVER knows and this package does not — a published `@zarel-ai/react` running
// against a newer platform — which is why the branch renders text and the input raises the dev-mode
// badge rather than refusing.
//
// The address and geolocation branches that used to live here were not a fallback, they were a
// DEFECT: the geolocation one emitted `{ lat, lng }` against a `{ latitude, longitude }` primitive,
// so a correct coordinate could not be saved, and the address one asked a person to hand-write JSON
// into a textarea. Both are now `../types/address.tsx` and `../types/geolocation.tsx`.

function isEmpty(value: unknown): boolean {
    return value === null || value === undefined || value === '';
}

export function DegradedDisplay({ value, className }: PerTypeDisplayProps): JSX.Element {
    if (isEmpty(value)) {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    // An unknown field_type — render as string. `stringFromInput` gives JSON for an object rather
    // than `[object Object]`, so an unreadable value is at least reported accurately.
    return <span className={className}>{stringFromInput(value)}</span>;
}

export function DegradedInput(props: PerTypeInputProps): JSX.Element {
    const { Input } = usePrimitives();
    const { id, value, onChange, disabled, className } = props;

    return (
        <Input
            id={id}
            type="text"
            value={isEmpty(value) ? '' : stringFromInput(value)}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled}
            className={className}
            aria-describedby={props['aria-describedby']}
            aria-invalid={props['aria-invalid']}
            aria-labelledby={props['aria-labelledby']}
        />
    );
}

// `isDegradedFieldType` used to live here as a hand-maintained `DEGRADED_FIELD_TYPES` set,
// and it had already drifted from the switch it was supposed to describe: `datetime` fell
// through to this file while being absent from the set, so it rendered as a text box AND
// raised no fallback badge — the defect could not even announce itself.
//
// It is DERIVED now, from `selectInputRenderer` in `../field-input`: a type is degraded iff
// the switch hands it to `DegradedInput`. One source, no second list to keep in step
// (spec `20260818-132747-closed-set-field-type`, T055).
