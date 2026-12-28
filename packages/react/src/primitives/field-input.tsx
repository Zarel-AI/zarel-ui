// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { usePrimitives } from '../provider/index.js';
import { useI18n } from '../i18n/use-i18n.js';
import { useFieldConstraintChecker } from '../validation/use-field-constraint-checker.js';
import { toConstrainedField } from '../validation/compile-field-validator.js';
import { describeDeferredRules } from '../validation/constraint-messages.js';
import { cn } from '../lib/cn.js';
import { StringInput } from './types/string.js';
import { MarkdownInput } from './types/markdown.js';
import { NumberInput } from './types/number.js';
import { BooleanInput } from './types/boolean.js';
import { EnumInput } from './types/enum.js';
import { EnumArrayInput } from './types/enum-array.js';
import { DateInput } from './types/date.js';
import { DateTimeInput } from './types/datetime.js';
import { TimeInput } from './types/time.js';
import { PeriodInput } from './types/period.js';
import { DurationInput } from './types/duration.js';
import { AddressInput } from './types/address.js';
import { GeolocationInput } from './types/geolocation.js';
import { DegradedInput } from './types/degraded.js';
import { ReferenceInput } from './types/reference-input.js';
import { CurrencyInput } from './types/currency.js';
import type { PerTypeInputProps } from './types/shared.js';

export interface FieldInputProps {
    field: FieldToolDefinition;
    value: unknown;
    onChange: (next: unknown) => void;
    error?: string;
    disabled?: boolean;
    className?: string;
    labelOverride?: string;
    /** Current reference label(s) from the record's `ref_labels` sidecar. */
    displayLabel?: string | Array<string | null>;
}

export function selectInputRenderer(field: FieldToolDefinition): (props: PerTypeInputProps) => React.JSX.Element {
    switch (field.type) {
    case 'string':
        return StringInput;
    case 'markdown':
        return MarkdownInput;
    case 'number':
        return NumberInput;
    case 'boolean':
        return BooleanInput;
    case 'enum':
        return EnumInput;
    case 'enum[]':
        return EnumArrayInput;
    case 'date':
        return DateInput;
    case 'datetime':
        return DateTimeInput;
    case 'time':
        return TimeInput;
    case 'period':
        return PeriodInput;
    case 'duration':
        return DurationInput;
    case 'reference':
    case 'reference[]':
        return ReferenceInput;
    case 'currency':
        // First-class: the degraded input emitted a BARE NUMBER against a
        // `{ amount, currency_code }` primitive, so the write boundary rejected every
        // currency edit from the dashboard.
        return CurrencyInput;
    case 'address':
        return AddressInput;
    case 'geolocation':
        return GeolocationInput;
    default:
        return DegradedInput;
    }
}

/**
 * A type is DEGRADED iff the switch above has no case for it — derived from the one place the
 * answer lives, never from a second list beside it. The predecessor was that second
 * list and it had already drifted: `datetime` fell through to `DegradedInput` while being
 * absent from the set, so it rendered as a text box and did not even raise the badge that
 * exists to say so.
 *
 * EVERY VOCABULARY MEMBER NOW HAS A CASE, and
 * `lint-field-type-has-a-renderer` holds that at a ceiling of zero. So this answers `true` only
 * for a type the SERVER knows and this copy of the library does not — a published package running
 * against a newer platform — which is the one case the fallback and its badge are still for.
 */
export function isDegradedFieldType(fieldType: string): boolean {
    return selectInputRenderer({ type: fieldType } as FieldToolDefinition) === DegradedInput;
}

function isDevMode(): boolean {
    // Bundlers replace process.env.NODE_ENV at build time. In Node test envs
    // (vitest), process.env is real; we read it once at evaluation time so
    // tests that set vi.stubEnv('NODE_ENV', 'production') read the override.
    if (typeof process === 'undefined' || !process.env) return true;
    return process.env.NODE_ENV !== 'production';
}

export function FieldInput(props: FieldInputProps): React.JSX.Element {
    const { Badge, Label } = usePrimitives();
    const { t } = useI18n();
    const checkConstraints = useFieldConstraintChecker();
    const { field, value, onChange, error, disabled, className, labelOverride, displayLabel } = props;
    const reactId = React.useId();
    const fieldId = `field-${reactId}`;
    const helperId = `${fieldId}-helper`;
    const disclosureId = `${fieldId}-server-validated`;

    // The DISCLOSURE (spec 20260818-injected-constraint-checker). A rule the checker cannot settle
    // is stated where a human reads a field's rules, rather than dropped — that silence is the
    // defect, not the absent enforcement (ADR-0045 §3: the form is not the enforcement boundary).
    //
    // Probed with `undefined` because the deferred set is a property of the DECLARATION, which is
    // the port's stated contract: it has to be legible before the user has typed anything.
    const deferred = React.useMemo(
        () => checkConstraints.deferred(toConstrainedField(field)),
        [checkConstraints, field],
    );

    const isComputed = field.compute !== undefined && field.compute !== null;
    const effectiveDisabled = disabled || isComputed;
    const safeOnChange = React.useCallback(
        (next: unknown) => {
            if (isComputed) return;
            onChange(next);
        },
        [isComputed, onChange],
    );

    const labelText = labelOverride ?? field.label ?? field.name;
    const descriptionText = field.description;
    const hasError = Boolean(error);
    const showFallbackBadge = isDegradedFieldType(field.type) && isDevMode();

    return (
        <div className={cn('flex flex-col gap-1.5', className)}>
            <div className="flex items-center gap-2">
                <Label htmlFor={fieldId}>
                    {labelText}
                    {field.required ? (
                        <span aria-hidden="true" className="ml-0.5 text-destructive">
                            *
                        </span>
                    ) : null}
                </Label>
                {showFallbackBadge ? (
                    <Badge
                        variant="outline"
                        className="border-amber-500 bg-amber-50 text-amber-700 text-[10px] font-normal"
                    >
                        {t('common.unknownFieldTypeBadge')}
                    </Badge>
                ) : null}
                {isComputed ? (
                    <Badge variant="secondary" className="text-[10px] font-normal">
                        computed
                    </Badge>
                ) : null}
            </div>
            {/*
              * `createElement` rather than `<Renderer …/>`: every renderer `selectInputRenderer`
              * can return is declared at module scope, so nothing is CREATED here — but a
              * capitalised local bound to a call result reads to `react-hooks/static-components`
              * as a component defined during render, which would reset its state on every one.
              * Calling `createElement` says "look this up and render it" and cannot be mistaken
              * for a definition.
              */}
            {React.createElement(selectInputRenderer(field), {
                id: fieldId,
                field,
                // The name the label above SHOWS, handed down rather than re-derived: a composite
                // names its own group with it, and a renderer reading `field.label` instead would
                // announce something other than a `labelOverride` the user sees.
                label: labelText,
                value,
                onChange: safeOnChange,
                displayLabel,
                disabled: effectiveDisabled,
                // The disclosure is DESCRIBED BY the input, not merely adjacent to it. Left out, a
                // screen-reader user hears the label and the description and never "Checked when
                // you save: uniqueness" — so the field reads as fully validated to exactly the
                // users who cannot scan the layout, which is the silence this spec exists to end.
                'aria-describedby': deferred.length > 0 ? `${helperId} ${disclosureId}` : helperId,
                'aria-invalid': hasError,
            })}
            <p
                id={helperId}
                className={cn(
                    'text-xs',
                    hasError ? 'text-destructive' : 'text-muted-foreground',
                )}
            >
                {hasError ? error : descriptionText ?? ''}
            </p>
            {deferred.length > 0 ? (
                <p id={disclosureId} className="text-xs text-muted-foreground">
                    {describeDeferredRules(deferred, t)}
                </p>
            ) : null}
        </div>
    );
}
