// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { StringDisplay } from './types/string';
import { MarkdownDisplay } from './types/markdown';
import { NumberDisplay } from './types/number';
import { BooleanDisplay } from './types/boolean';
import { EnumDisplay } from './types/enum';
import { EnumArrayDisplay } from './types/enum-array';
import { DateDisplay } from './types/date';
import { ReferenceDisplay } from './types/reference';
import { TimeDisplay } from './types/time';
import { PeriodDisplay } from './types/period';
import { DurationDisplay } from './types/duration';
import { AddressDisplay } from './types/address';
import { GeolocationDisplay } from './types/geolocation';
import { DegradedDisplay } from './types/degraded';
import { CurrencyDisplay } from './types/currency';

export interface FieldDisplayProps {
    field: FieldToolDefinition;
    value: unknown;
    /** Resolved reference label(s) from the record's `ref_labels` sidecar. */
    displayLabel?: string | Array<string | null>;
    className?: string;
}

export function FieldDisplay(props: FieldDisplayProps): JSX.Element {
    const { field } = props;
    switch (field.type) {
    case 'string':
        return <StringDisplay {...props} />;
    case 'markdown':
        return <MarkdownDisplay {...props} />;
    case 'number':
        return <NumberDisplay {...props} />;
    case 'boolean':
        return <BooleanDisplay {...props} />;
    case 'enum':
        return <EnumDisplay {...props} />;
    case 'enum[]':
        return <EnumArrayDisplay {...props} />;
    case 'date':
    case 'datetime':
        // NG-003 / QI-009: `datetime` is a first-class temporal type across
        // the validator + filter dispatch sites; route it to the real date
        // renderer here too (DateDisplay branches on field.type for time).
        return <DateDisplay {...props} />;
    case 'reference':
    case 'reference[]':
        // ADR-0134: first-class reference rendering (label from ref_labels,
        // `<entity>#<id>` fallback) — no longer the degraded fallback.
        return <ReferenceDisplay {...props} />;
    case 'currency':
        // First-class: the degraded branch read the amount with `numberFromInput`, which
        // returns undefined for the stored `{ amount, currency_code }` object, so every
        // currency value rendered as `[object Object]` with an empty code.
        return <CurrencyDisplay {...props} />;
    case 'time':
        // NG-D: a wall-clock time, rendered in the stored zoneless form's own precision —
        // never through DateDisplay, which would need an instant it does not have.
        return <TimeDisplay {...props} />;
    case 'period':
        return <PeriodDisplay {...props} />;
    case 'duration':
        return <DurationDisplay {...props} />;
    case 'address':
        return <AddressDisplay {...props} />;
    case 'geolocation':
        // First-class: the degraded branch read `lat`/`lng`, two keys the type does not have, so
        // a correctly stored coordinate rendered as raw JSON here and could not be saved at all
        // from the matching input.
        return <GeolocationDisplay {...props} />;
    default:
        // A field type this copy of the library does not know — see `isDegradedFieldType`.
        return <DegradedDisplay {...props} />;
    }
}
