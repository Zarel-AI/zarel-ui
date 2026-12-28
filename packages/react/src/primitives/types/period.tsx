// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
// `period` — a pure-calendar ISO-8601 span `P[n]Y[n]M[n]W[n]D` (ADR-0122 NG-B), first-class
// instead of the degraded fallback.
//
// A calendar span is a STRING, so the fallback text box emitted the right primitive and the wrong
// value: nothing in the form said the field wanted `P1Y2M`, so `1 year`, `12 months` and `1y` all
// reached `buildPeriod` and were refused there. The composite below can only emit what the format
// accepts — the components are numbers and `periodText` writes the syntax — so the shape stops
// being something a user has to know.
//
// FOUR BOXES AND A SIGN, not one text box with a hint. Y/M/W/D are the whole vocabulary of the
// type (the regex admits no other component and no time part), and the sign is a real part of it:
// `-P1D` is a valid stored period, so a control that could not express it would silently rewrite
// one the first time anybody edited a record carrying it.

import { usePrimitives } from '../../provider/index.js';
import { useI18n } from '../../i18n/use-i18n.js';
import { cn } from '../../lib/cn.js';
import { numberFromInput, periodFromInput, periodText, stringFromInput } from '../../validation/coercers.js';
import type { CalendarPeriod } from '../../validation/coercers.js';
import { EM_DASH, formatCalendarPeriod } from '../../lib/format-value.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';
import { FieldGroup } from './field-group.js';
import { useCompositeValue } from './use-composite-value.js';

/** The components, in the fixed order ISO-8601 spells them. */
type PeriodComponent = 'years' | 'months' | 'weeks' | 'days';

const EMPTY: CalendarPeriod = { negative: false, years: 0, months: 0, weeks: 0, days: 0 };


/**
 * Whether a span STATES a sign. One with no components states none — a stored `P0D`, because `P0D`
 * and a negative zero are one span — and neither does an absent value, which callers check first.
 * Both cases read the sign from memory instead, which is what lets a tick on either survive until a
 * count carries it.
 */
function statesSign(period: CalendarPeriod): boolean {
    return periodText(period) !== undefined;
}

/**
 * A box's text as a component count. Empty is 0 — an omitted component, which is what the format
 * itself does with it. Negative and fractional counts are not periods: the sign belongs to the
 * whole span and a fraction of a calendar month has no meaning, so both are clamped here rather
 * than dropped by `periodText` on the way out, where the box would keep showing what was refused.
 */
function componentFromControl(raw: string): number {
    const parsed = numberFromInput(raw);
    return parsed === undefined ? 0 : Math.max(0, Math.trunc(parsed));
}

export function PeriodDisplay({ value, className }: PerTypeDisplayProps): React.JSX.Element {
    const { locale } = useI18n();
    if (value === null || value === undefined || value === '') {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    const period = periodFromInput(value);
    if (period === undefined) {
        // Present and not a period — rendered raw for the reason `CurrencyDisplay` renders a bare
        // amount: "no value" and "a value the boundary would refuse" must not read the same.
        return <span className={className}>{stringFromInput(value)}</span>;
    }
    return <span className={className}>{formatCalendarPeriod(period, { locale })}</span>;
}

export function PeriodInput(props: PerTypeInputProps): React.JSX.Element {
    const { Checkbox, Input, Label } = usePrimitives();
    const { t } = useI18n();
    const { id, value, onChange, disabled } = props;
    const parsed = periodFromInput(value);
    const current = parsed ?? EMPTY;

    /**
     * The sign survives an emptied period, and it has to: a period with every component at zero has
     * no spelling (`periodText` answers `undefined`), so a sign read from the VALUE alone would be
     * lost the moment the boxes were cleared — and a user who ticks the sign BEFORE typing a count
     * would watch the tick undo itself. Same problem, and same answer, as the remembered currency
     * code in `types/currency.tsx`: STATE, because the render reads it.
     *
     * It is re-derived only when a value arrives that THIS COMPONENT DID NOT EMIT, and that
     * qualification is the whole of it. "Re-derive on every value change" was measured wrong in both
     * directions against a controlled parent: clearing the last box of a stored `-P2D` emits
     * `undefined`, the prop changes, and the sign the user never touched is gone — retyping gives
     * `P3D`, the silent sign flip this control exists to prevent. The question is not whether the
     * value changed but whether WE changed it, so the last emitted value is remembered beside it.
     *
     * A value from outside — a form reset, or a second record in the same mounted form — still
     * clears the tick, which is the case a remembered currency code can do without: a code that
     * outlives its value is re-resolved from the declaration, while a remembered SIGN changes what
     * the next count means. React's documented shape for "adjust state when a prop changes" is a
     * previous-prop STATE rather than a ref: the comparison has to survive a render that is
     * thrown away.
     */
    const carriesSign = parsed !== undefined && statesSign(parsed);

    const [seenNegative, setSeenNegative] = React.useState(false);
    const [seenValue, setSeenValue] = React.useState<unknown>(value);
    const [emitted, setEmitted] = React.useState<{ value: unknown } | null>(null);
    // A value that states a sign teaches it. Without this the memory is only ever written by the
    // tick, so a stored `-P2D` cleared to nothing fell back to the initial `false` and the next count
    // came out positive — the sign flip, arrived at from the other side.
    if (carriesSign && parsed.negative !== seenNegative) setSeenNegative(parsed.negative);
    if (value !== seenValue) {
        setSeenValue(value);
        // Ours, or somebody else's? Only somebody else's decides the sign. `emitted` is wrapped so
        // that "we emitted `undefined`" is distinguishable from "we have emitted nothing".
        if (emitted === null || value !== emitted.value) setSeenNegative(carriesSign ? parsed.negative : false);
    }
    const negative = carriesSign ? parsed.negative : seenNegative;

    /**
     * Both halves of what a sub-edit merges onto go through `useCompositeValue`, so a count typed in
     * the same batch as another lands on top of it rather than on the stale prop. The
     * remembered sign is one of those halves: a tick on an all-zero span writes only the memory, and
     * read from this render's state a count in the same batch lost it.
     */
    const composite = useCompositeValue<unknown>(value, onChange);
    const sign = useCompositeValue(negative, setSeenNegative);

    /** The span a sub-edit merges onto, carrying its own sign when it states one and the memory's otherwise. */
    const base = (): CalendarPeriod => {
        const held = periodFromInput(composite.latest());
        return { ...(held ?? EMPTY), negative: held !== undefined && statesSign(held) ? held.negative : sign.latest() };
    };

    /** The one way out: the emission is remembered as OURS beside handing it to the field. */
    const send = (text: string | undefined): void => {
        setEmitted({ value: text });
        composite.emit(text);
    };

    /**
     * The sign alone is not a value, so a tick that cannot be carried writes NOTHING.
     *
     * `periodText` answers `undefined` for an all-zero span, and a field that STORES one — `P0D`, the
     * form `canonicalPeriodString` writes for a zero calendar
     * span — has every box at zero. Routing the tick through `emit` therefore ERASED such a record
     * for a gesture that said nothing about whether the field has a value. Making the tick write
     * `P0D` instead was worse: then no keystroke anywhere in the control could empty the field,
     * because every box already reads zero.
     *
     * So the boxes own whether there is a value and the tick owns only the sign. A stored `P0D` shows
     * its zero in Days (see `boxText`); deleting that zero clears the field, which is a deliberate
     * edit, and typing a count writes a real span.
     */
    const emitSign = (isNegative: boolean): void => {
        const text = periodText({ ...base(), negative: isNegative });
        sign.emit(isNegative);
        if (text !== undefined) send(text);
    };

    /**
     * A stored zero span shows its zero, in DAYS — the form the boundary canonicalizes it to. All
     * blank boxes would make "no period" and "a zero period" read the same in the one place the
     * difference is editable. Every other zero component stays blank rather than showing a count
     * nobody entered.
     */
    const storedZero = parsed !== undefined && !carriesSign;
    const boxText = (count: number, part: PeriodComponent): string => {
        if (count !== 0) return String(count);
        return storedZero && part === 'days' ? '0' : '';
    };

    const components: ReadonlyArray<{ part: PeriodComponent; label: string }> = [
        { part: 'years', label: t('forms.period.years') },
        { part: 'months', label: t('forms.period.months') },
        { part: 'weeks', label: t('forms.period.weeks') },
        { part: 'days', label: t('forms.period.days') },
    ];

    const negativeId = `${id}-negative`;

    return (
        <FieldGroup input={props} className="flex flex-wrap items-end gap-2">
            {components.map(({ part, label }) => {
                const partId = `${id}-${part}`;
                return (
                    <div key={part} className="flex flex-col gap-1">
                        <Label htmlFor={partId} className="text-xs text-muted-foreground">{label}</Label>
                        <Input
                            id={partId}
                            type="number"
                            min="0"
                            step="1"
                            className="w-20"
                            value={boxText(current[part], part)}
                            onChange={(event) => send(periodText({
                                ...base(),
                                [part]: componentFromControl(event.target.value),
                            }))}
                            disabled={disabled}
                        />
                    </div>
                );
            })}
            <div className="flex items-center gap-2">
                <Checkbox
                    id={negativeId}
                    checked={negative}
                    disabled={disabled}
                    onCheckedChange={(next) => emitSign(next === true)}
                />
                <Label htmlFor={negativeId} className="text-xs text-muted-foreground">
                    {t('forms.period.negative')}
                </Label>
            </div>
        </FieldGroup>
    );
}
