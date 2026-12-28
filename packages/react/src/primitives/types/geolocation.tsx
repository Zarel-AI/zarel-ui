// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
// `geolocation` — the jsonb-backed `{ latitude, longitude }` primitive
// (`field-types/types/geolocation.ts`), first-class instead of the degraded fallback.
//
// THIS ONE COULD NEVER BE SAVED, and not because of what the user typed. The fallback input parsed
// a `lat,lng` text box and emitted `{ lat, lng }` — two keys the type does not have — so a user who
// entered a perfectly good coordinate got `expected "number (latitude)", got "undefined"` from the
// write boundary. Exactly the `currency` defect, with the wrong-shape emission hidden one level
// deeper: the value was an object, so it looked right until the boundary read its keys.

import { usePrimitives } from '../../provider/index.js';
import { useI18n } from '../../i18n/use-i18n.js';
import { cn } from '../../lib/cn.js';
import { numberFromInput, objectFromInput, stringFromInput } from '../../validation/coercers.js';
import { EM_DASH } from '../../lib/format-value.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';
import { FieldGroup } from './field-group.js';
import { useCompositeValue } from './use-composite-value.js';

/** The declared keys. Spelled out in full — `lat`/`lng` is what the fallback got wrong. */
type Coordinate = 'latitude' | 'longitude';

/** Both of them, in reading order. The type's shape is EXACTLY these two. */
const COORDINATES: readonly Coordinate[] = ['latitude', 'longitude'];

/** One coordinate as a number, or `undefined` when the value does not carry it as one. */
function coordinate(held: Record<string, unknown>, key: Coordinate): number | undefined {
    const value = held[key];
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** The WGS84 range of each coordinate — stated to the control, which is where a person reads it. */
const RANGE: Readonly<Record<Coordinate, { min: number; max: number }>> = {
    latitude: { min: -90, max: 90 },
    longitude: { min: -180, max: 180 },
};

/**
 * A coordinate as text, for a box and for the read view.
 *
 * `String`, not `formatNumber`: `Intl.NumberFormat` rounds to three fraction digits by default,
 * which would show two points 40 metres apart as the same place, and its grouping separator makes
 * the number unusable to paste into anything that reads coordinates.
 */
function coordinateText(value: number | undefined): string {
    return value === undefined ? '' : String(value);
}

export function GeolocationDisplay({ value, className }: PerTypeDisplayProps): JSX.Element {
    if (value === null || value === undefined || value === '') {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    // Read ONCE. `objectFromInput` copies the whole stored object, and asking it per coordinate cost
    // a copy per coordinate per render — two here, and five in `AddressDisplay`, on every cell of
    // every row of a list.
    const held = objectFromInput(value);
    const latitude = coordinate(held, 'latitude');
    const longitude = coordinate(held, 'longitude');
    if (latitude === undefined || longitude === undefined) {
        // A point needs BOTH, so anything less is rendered raw — which is also what shows a value
        // written under the fallback's `{ lat, lng }` keys for what it is. Rendering the pair from
        // one coordinate printed a bare trailing comma (`40.7, `), and a half-coordinate is a value
        // this very input can emit: `emit` drops a key whose box is not a number.
        return <span className={className}>{stringFromInput(value)}</span>;
    }
    return (
        <span className={className}>
            {coordinateText(latitude)}, {coordinateText(longitude)}
        </span>
    );
}

export function GeolocationInput(props: PerTypeInputProps): JSX.Element {
    const { Input, Label } = usePrimitives();
    const { t } = useI18n();
    const { id, value, onChange, disabled } = props;
    const held = objectFromInput(value);
    const composite = useCompositeValue(value, onChange);

    /**
     * The emitted value is built from the two DECLARED keys and nothing else — unlike `AddressInput`,
     * which copies what it does not recognize.
     *
     * The difference is the shape: an address can plausibly carry a key this control does not offer,
     * while a geolocation is exactly two numbers. Copying the rest forward meant that REPAIRING a
     * record written under the fallback's `{ lat, lng }` — the very defect this file exists for —
     * left the junk keys in the stored jsonb for good, since the validator only checks that
     * `latitude` and `longitude` are numbers and the read view would never show them again.
     *
     * A box holding text that is not a number contributes no key, rather than storing the text: the
     * two keys are numbers, and the form's validator then names the one that is missing instead of
     * the boundary reporting the type of the whole field.
     */
    const emit = (key: Coordinate, raw: string): void => {
        const base = objectFromInput(composite.latest());
        const next: Record<string, number> = {};
        for (const each of COORDINATES) {
            const coordinateValue = each === key ? numberFromInput(raw) : coordinate(base, each);
            if (coordinateValue !== undefined) next[each] = coordinateValue;
        }
        composite.emit(Object.keys(next).length === 0 ? undefined : next);
    };

    const coordinates: ReadonlyArray<{ key: Coordinate; label: string }> = [
        { key: 'latitude', label: t('forms.geolocation.latitude') },
        { key: 'longitude', label: t('forms.geolocation.longitude') },
    ];

    return (
        <FieldGroup input={props} className="flex flex-wrap gap-2">
            {coordinates.map(({ key, label }) => {
                const partId = `${id}-${key}`;
                return (
                    <div key={key} className="flex flex-col gap-1">
                        <Label htmlFor={partId} className="text-xs text-muted-foreground">{label}</Label>
                        <Input
                            id={partId}
                            type="number"
                            // `any`, because the default step is 1 and a coordinate is a decimal:
                            // the control would mark every real latitude as out of step.
                            step="any"
                            // The range is part of what a coordinate IS, and the control is where a
                            // person finds out. It is an affordance, not enforcement: React reads
                            // `event.target.value` whatever the control thinks of it, and the write
                            // boundary checks only that each is a number — so nothing that was
                            // saveable stops being saveable.
                            min={RANGE[key].min}
                            max={RANGE[key].max}
                            value={coordinateText(coordinate(held, key))}
                            onChange={(event) => emit(key, event.target.value)}
                            disabled={disabled}
                        />
                    </div>
                );
            })}
        </FieldGroup>
    );
}
