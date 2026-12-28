// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import { usePrimitives } from '../../provider/index.js';
import { cn } from '../../lib/cn.js';
import { numberFromInput, stringFromInput } from '../../validation/coercers.js';
import { EM_DASH } from '../../lib/format-value.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';

/**
 * `currency` — first-class display + input, following the `reference` precedent rather
 * than staying in the degraded fallback bag.
 *
 * ## What was broken, and it was four things, not the "lossy" one that was filed
 *
 * The stored primitive is `{ amount: number, currency_code: string }` (`field-types/types/currency.ts`
 * — `Validatable` requires both, and nothing canonicalizes the field on write: `validation.ts` only
 * canonicalizes TEMPORAL types).
 *
 *   1. **The write was rejected outright.** The input emitted a BARE NUMBER
 *      (`onChange(numberFromInput(raw))`), which the write boundary answers with
 *      `expected "object { amount, currency_code }", got "number"`. A currency field could not be
 *      saved from the dashboard at all.
 *   2. **Editing an existing value showed an empty box.** `numberFromInput` returns `undefined` for
 *      an object, so the amount never reached the input.
 *   3. **Display rendered `[object Object]`** — same cause, then `stringFromInput(value)` on the
 *      object.
 *   4. **The currency code never appeared.** Both sides read `field.config.currency_code`; the
 *      declared key is `config.default_currency`, required by `currency`'s `DeclarationValidatable`
 *      and spelled that way at all four authored sites. `?? ''` made it a permanently empty badge.
 *
 * The code is read from ONE place here (`declaredCurrencyCode`) so the declaration key cannot be
 * spelled two ways again.
 */

/** The stored shape. Both keys are required by the type's own validator — neither is optional. */
export interface CurrencyValue {
    readonly amount: number;
    readonly currency_code: string;
}

/**
 * The currency code a field's DECLARATION names (`config.default_currency`). The single
 * reader of that key in this package.
 */
export function declaredCurrencyCode(config: Readonly<Record<string, unknown>> | undefined): string | undefined {
    const declared = config?.default_currency;
    return typeof declared === 'string' && declared !== '' ? declared : undefined;
}

/** The amount inside a stored currency value, or `undefined` when there is not one. */
export function currencyAmount(value: unknown): number | undefined {
    if (value === null || typeof value !== 'object') return undefined;
    const amount = (value as Record<string, unknown>).amount;
    return typeof amount === 'number' && Number.isFinite(amount) ? amount : undefined;
}

/**
 * The code the VALUE ITSELF carries, with no fallback — `undefined` when the value has none.
 *
 * Separate from {@link currencyCode} deliberately, and the distinction is load-bearing: the first
 * version of the input remembered `currencyCode(...)` across an emptied box, but that function falls
 * back to the declaration, so it is never `undefined` when a default exists — the "remembered" code
 * was immediately overwritten by the default and the re-denomination it was meant to prevent
 * happened anyway. Remembering requires a reader that can say "the value carried none".
 */
export function valueCurrencyCode(value: unknown): string | undefined {
    if (value !== null && typeof value === 'object') {
        const code = (value as Record<string, unknown>).currency_code;
        if (typeof code === 'string' && code !== '') return code;
    }
    return undefined;
}

/**
 * The code to show for a value, falling back to the field's declared default.
 *
 * The VALUE wins: a record stored under a code the declaration has since changed must keep
 * displaying the code it was written with, not be silently relabelled by an edit to the contract.
 */
export function currencyCode(
    value: unknown,
    config: Readonly<Record<string, unknown>> | undefined,
): string | undefined {
    return valueCurrencyCode(value) ?? declaredCurrencyCode(config);
}

export function CurrencyDisplay({ field, value, className }: PerTypeDisplayProps): React.JSX.Element {
    if (value === null || value === undefined || value === '') {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    const amount = currencyAmount(value);
    if (amount === undefined) {
        // A value that is PRESENT but not `{ amount, currency_code }` — a bare number from a seed,
        // an import, or any writer that bypassed the write boundary. Render it rather than an
        // em-dash: the degraded branch this replaced at least showed the number, and an operator
        // triaging a repair queue must be able to tell "no value" from "a value in the wrong
        // shape". An em-dash for both is the state that most needs to be visible, hidden.
        return <span className={className}>{stringFromInput(value)}</span>;
    }
    const code = currencyCode(value, field.config);
    return (
        <span className={className}>
            {amount}{code ? ` ${code}` : ''}
        </span>
    );
}

export function CurrencyInput(props: PerTypeInputProps): React.JSX.Element {
    const { Badge, Input } = usePrimitives();
    const { id, field, value, onChange, disabled, className } = props;
    const amount = currencyAmount(value);

    /**
     * The code survives an emptied amount box.
     *
     * Clearing the field emits `undefined`, which erases the value AND the code it carried — so
     * retyping a number resolved the code from the DECLARATION instead, silently re-denominating a
     * stored amount: a record written as `{amount: 10, currency_code: 'EUR'}` came back as `USD`
     * once the contract's default had changed. That is exactly what `currencyCode`'s own contract
     * forbids, so the last code SEEN is remembered across the empty state rather than re-derived.
     *
     * STATE, not a ref, because the render READS it: what this input displays depends on the
     * remembered code, and a ref that is written and read during render is a value React is
     * allowed to discard with the render that produced it. Adjusting state during render is the
     * documented shape for "derive from a prop I have already seen" — the setter is conditional,
     * so it re-renders once and settles.
     */
    const [seenCode, setSeenCode] = React.useState<string | undefined>(undefined);
    const ownCode = valueCurrencyCode(value);
    if (ownCode !== undefined && ownCode !== seenCode) setSeenCode(ownCode);
    // The value's own code, else the last one this input saw, else the declaration. The middle term
    // is the whole point: it is what survives the empty state between two keystrokes.
    const code = ownCode ?? seenCode ?? declaredCurrencyCode(field.config);

    return (
        <div className="flex items-center gap-2">
            <Input
                id={id}
                type="number"
                value={amount === undefined ? '' : String(amount)}
                onChange={(event) => {
                    const next = numberFromInput(event.target.value);
                    if (next === undefined) {
                        onChange(undefined);
                        return;
                    }
                    // The WHOLE primitive, never a bare number. When no code is resolvable the
                    // field's declaration is invalid — publish requires `config.default_currency`
                    // — so the object goes out without one and the server names
                    // `currency_code` in its 422. Emitting an empty string instead would store a
                    // value that is not an ISO code, and emitting a bare number would make the
                    // error name the whole field's type rather than the missing key.
                    onChange(code === undefined ? { amount: next } : { amount: next, currency_code: code });
                }}
                disabled={disabled}
                className={className}
                aria-describedby={props['aria-describedby']}
                aria-invalid={props['aria-invalid']}
                aria-labelledby={props['aria-labelledby']}
            />
            {code ? <Badge variant="outline">{code}</Badge> : null}
        </div>
    );
}
