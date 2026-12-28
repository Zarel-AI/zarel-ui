// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
// `address` — the jsonb-backed `{ street, city, state?, zip?, country }` primitive
// (`field-types/types/address.ts`), first-class instead of the degraded fallback.
//
// What it fell through to was a `<Textarea>` holding `JSON.stringify(value, null, 2)`, parsed back
// with `JSON.parse` on every keystroke and handing the RAW TEXT to `onChange` whenever the parse
// failed — so the form asked a person to hand-write JSON, and any half-typed state went to the
// write boundary as a string. That is the `currency` defect one shape further along: a structured
// primitive edited through a control that cannot produce it.
//
// FIVE BOXES, which is the declared shape and nothing else. `state` and `zip` are the two the
// validator marks optional; an emptied box DROPS its key rather than storing `''`, because an empty
// string is a string the boundary accepts — a blank street would be stored as present.

import { usePrimitives } from '../../provider/index.js';
import { useI18n } from '../../i18n/use-i18n.js';
import { cn } from '../../lib/cn.js';
import { objectFromInput, stringFromInput } from '../../validation/coercers.js';
import { EM_DASH } from '../../lib/format-value.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';
import { FieldGroup } from './field-group.js';
import { useCompositeValue } from './use-composite-value.js';

/** The declared keys, in reading order. */
type AddressPart = 'street' | 'city' | 'state' | 'zip' | 'country';

/** All five, in that order. `state` and `zip` are the two the validator marks optional. */
const PARTS: readonly AddressPart[] = ['street', 'city', 'state', 'zip', 'country'];

/** One part as editable text. A non-string is NOT rendered into a box it would be saved from. */
function partText(held: Record<string, unknown>, part: AddressPart): string {
    const value = held[part];
    return typeof value === 'string' ? value : '';
}

/** A part that is PRESENT and not a string — a value the boundary will refuse, naming that key. */
function isMistyped(held: Record<string, unknown>, part: AddressPart): boolean {
    return held[part] !== undefined && typeof held[part] !== 'string';
}

export function AddressDisplay({ value, className }: PerTypeDisplayProps): JSX.Element {
    if (value === null || value === undefined || value === '') {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    // Read ONCE: `objectFromInput` copies the whole stored object, and asking it per part cost five
    // copies per render, on every cell of every row of a list.
    const held = objectFromInput(value);
    const parts = PARTS.map((part) => partText(held, part));
    if (parts.every((part) => part === '') || PARTS.some((part) => isMistyped(held, part))) {
        // Present and carrying none of the declared keys as text, or carrying one of them as
        // something else — rendered raw for the reason `CurrencyDisplay` renders a bare amount: a
        // value the boundary would refuse must not read as an empty field. The MISTYPED half matters
        // as much as the absent one: `{ street: 12, city: 'NYC' }` rendered as a tidy `NYC` while
        // being unsaveable, with nothing anywhere pointing at the street.
        return <span className={className}>{stringFromInput(value)}</span>;
    }
    const [street, city, state, zip, country] = parts as [string, string, string, string, string];
    // The postal reading order, with every absent part closing up rather than leaving a gap or a
    // stray comma.
    const lines = [
        street,
        [city, [state, zip].filter((part) => part !== '').join(' ')].filter((part) => part !== '').join(', '),
        country,
    ].filter((line) => line !== '');
    return (
        <span className={cn('flex flex-col', className)}>
            {/*
              * Keyed by POSITION, because the list is positional — street, then city/state/zip, then
              * country — and not identity-bearing. Keying by the text itself made an address whose
              * lines repeat a string collide, which React reports as unsupported and is a city-state
              * away from ordinary: `{ street: 'Singapore', city: 'Singapore', country: 'Singapore' }`.
              */}
            {lines.map((line, index) => <span key={index}>{line}</span>)}
        </span>
    );
}

export function AddressInput(props: PerTypeInputProps): JSX.Element {
    const { Input, Label } = usePrimitives();
    const { t } = useI18n();
    const { id, value, onChange, disabled } = props;
    const held = objectFromInput(value);
    const composite = useCompositeValue(value, onChange);

    const emit = (part: AddressPart, raw: string): void => {
        const next = objectFromInput(composite.latest());
        if (raw === '') delete next[part];
        else next[part] = raw;
        composite.emit(Object.keys(next).length === 0 ? undefined : next);
    };

    const parts: ReadonlyArray<{ part: AddressPart; label: string }> = [
        { part: 'street', label: t('forms.address.street') },
        { part: 'city', label: t('forms.address.city') },
        { part: 'state', label: t('forms.address.state') },
        { part: 'zip', label: t('forms.address.zip') },
        { part: 'country', label: t('forms.address.country') },
    ];

    return (
        <FieldGroup input={props} className="flex flex-col gap-2">
            {parts.map(({ part, label }) => {
                const partId = `${id}-${part}`;
                return (
                    <div key={part} className="flex flex-col gap-1">
                        <Label htmlFor={partId} className="text-xs text-muted-foreground">{label}</Label>
                        <Input
                            id={partId}
                            type="text"
                            value={partText(held, part)}
                            onChange={(event) => emit(part, event.target.value)}
                            disabled={disabled}
                        />
                    </div>
                );
            })}
        </FieldGroup>
    );
}
